import { useCallback, useEffect, useRef, useState } from 'react';
import { average, detect, distance, loadFaceApi, snapshot, type FaceCheck } from '../lib/face';
import { Alert, Spinner } from './ui';

export interface FaceCapture {
  descriptor: number[];
  photo: string;
}

interface Props {
  actionLabel: string;
  busy?: boolean;
  onCapture: (capture: FaceCapture) => void | Promise<void>;
}

const SAMPLES = 3; // consecutive good frames required
const MIN_SCORE = 0.7;
const MIN_FACE_RATIO = 0.22; // face width / frame width – must be close to the camera
const MAX_SAMPLE_SPREAD = 0.4; // all samples must be of the same face

type Phase = 'loading' | 'ready' | 'capturing' | 'error';

function hint(check: FaceCheck | null, videoWidth: number): { text: string; ok: boolean } {
  if (!check) return { text: 'Starting camera…', ok: false };
  if (check.kind === 'none') return { text: 'No face found – look straight at the camera', ok: false };
  if (check.kind === 'many') return { text: `${check.count} faces found – only you should be in the frame`, ok: false };
  if (check.box.width / videoWidth < MIN_FACE_RATIO) return { text: 'Move closer to the camera', ok: false };
  if (check.score < MIN_SCORE) return { text: 'Hold still in good light', ok: false };
  return { text: 'Face detected – ready', ok: true };
}

export function FaceCamera({ actionLabel, busy = false, onCapture }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState<string | null>(null);
  const [check, setCheck] = useState<FaceCheck | null>(null);
  const [videoWidth, setVideoWidth] = useState(640);
  const [videoHeight, setVideoHeight] = useState(480);
  const capturingRef = useRef(false);

  // camera + model start-up, then a live detection loop for on-screen guidance
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            window.isSecureContext
              ? 'This browser cannot access the camera.'
              : 'Camera needs a secure (HTTPS) connection. Open the portal over https://.',
          );
        }
        const [faceapi, media] = await Promise.all([
          loadFaceApi(),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false }),
        ]);
        stream = media;
        if (stopped || !videoRef.current) return;
        const video = videoRef.current;
        video.srcObject = media;
        await video.play();
        setVideoWidth(video.videoWidth || 640);
        setVideoHeight(video.videoHeight || 480);
        setPhase('ready');

        const loop = async () => {
          if (stopped) return;
          if (!capturingRef.current && video.readyState >= 2) {
            try {
              const result = await detect(faceapi, video);
              if (!stopped) setCheck(result);
            } catch {
              /* skip a bad frame */
            }
          }
          timer = setTimeout(loop, 300);
        };
        loop();
      } catch (err) {
        if (stopped) return;
        const e = err as Error & { name?: string };
        const msg =
          e.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access for this site and reload the page.'
            : e.name === 'NotFoundError'
              ? 'No camera found on this device.'
              : e.message || 'Could not start the camera or load face models.';
        setError(msg);
        setPhase('error');
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    capturingRef.current = true;
    setPhase('capturing');
    setError(null);
    try {
      const faceapi = await loadFaceApi();
      const samples: Float32Array[] = [];
      for (let attempt = 0; attempt < 15 && samples.length < SAMPLES; attempt++) {
        const r = await detect(faceapi, video);
        setCheck(r);
        if (r.kind === 'one' && r.score >= MIN_SCORE && r.box.width / video.videoWidth >= MIN_FACE_RATIO) {
          samples.push(r.descriptor);
        } else {
          samples.length = 0; // need consecutive good frames
        }
        await new Promise((res) => setTimeout(res, 200));
      }
      if (samples.length < SAMPLES) {
        throw new Error('Could not get a clear view of your face. Face the camera in good light and try again.');
      }
      for (let i = 0; i < samples.length; i++)
        for (let j = i + 1; j < samples.length; j++)
          if (distance(samples[i], samples[j]) > MAX_SAMPLE_SPREAD)
            throw new Error('Face changed during the scan. Keep still and try again.');
      const photo = snapshot(video);
      await onCapture({ descriptor: average(samples), photo });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      capturingRef.current = false;
      setPhase('ready');
    }
  }, [onCapture]);

  const h = hint(check, videoWidth);
  const box = check?.kind === 'one' ? check.box : null;

  return (
    <div className="camera">
      <div className="camera-frame" style={{ aspectRatio: `${videoWidth} / ${videoHeight}` }}>
        <video ref={videoRef} playsInline muted className="camera-video" />
        {box && (
          <div
            className={`face-box ${h.ok ? 'ok' : ''}`}
            style={{
              // video is mirrored, so mirror the box too
              left: `${((videoWidth - box.x - box.width) / videoWidth) * 100}%`,
              top: `${(box.y / videoHeight) * 100}%`,
              width: `${(box.width / videoWidth) * 100}%`,
              height: `${(box.height / videoHeight) * 100}%`,
            }}
          />
        )}
        <div className="camera-guide" aria-hidden />
        {phase === 'loading' && (
          <div className="camera-overlay">
            <Spinner label="Loading camera and face models…" />
          </div>
        )}
      </div>
      {phase !== 'error' && phase !== 'loading' && (
        <p className={`camera-hint ${h.ok ? 'ok' : ''}`}>{phase === 'capturing' ? 'Scanning… hold still' : h.text}</p>
      )}
      {error && <Alert>{error}</Alert>}
      {phase !== 'error' && (
        <button className="btn btn-primary btn-lg btn-block" disabled={phase !== 'ready' || busy || !h.ok} onClick={capture}>
          {phase === 'capturing' || busy ? 'Please wait…' : actionLabel}
        </button>
      )}
    </div>
  );
}
