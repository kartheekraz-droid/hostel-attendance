/**
 * Face recognition in the browser using face-api.js (@vladmandic/face-api).
 * The library (~1.5 MB) and models (~7 MB) load only when a camera page opens.
 */
type FaceApi = typeof import('@vladmandic/face-api');

const MODEL_URL = (import.meta.env.VITE_FACE_MODEL_URL as string | undefined) ?? '/models';

let loading: Promise<FaceApi> | null = null;

export function loadFaceApi(): Promise<FaceApi> {
  if (!loading) {
    loading = (async () => {
      const faceapi = await import('@vladmandic/face-api');
      // tf.ready() exists at runtime but is missing from face-api's bundled typings
      const tf = faceapi.tf as unknown as { ready?: () => Promise<void> };
      await tf.ready?.();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      ]);
      return faceapi;
    })().catch((err: unknown) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}

export type FaceCheck =
  | { kind: 'none' }
  | { kind: 'many'; count: number }
  | { kind: 'one'; score: number; box: { x: number; y: number; width: number; height: number }; descriptor: Float32Array };

export async function detect(faceapi: FaceApi, video: HTMLVideoElement): Promise<FaceCheck> {
  const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
  const results = await faceapi.detectAllFaces(video, options).withFaceLandmarks().withFaceDescriptors();
  if (results.length === 0) return { kind: 'none' };
  if (results.length > 1) return { kind: 'many', count: results.length };
  const r = results[0];
  const { x, y, width, height } = r.detection.box;
  return { kind: 'one', score: r.detection.score, box: { x, y, width, height }, descriptor: r.descriptor };
}

export function distance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

export function average(descriptors: ArrayLike<number>[]): number[] {
  const out = new Array<number>(descriptors[0].length).fill(0);
  for (const d of descriptors) for (let i = 0; i < out.length; i++) out[i] += d[i] / descriptors.length;
  return out;
}

export function snapshot(video: HTMLVideoElement, width = 240): string {
  const canvas = document.createElement('canvas');
  const scale = width / video.videoWidth;
  canvas.width = width;
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.translate(canvas.width, 0); // mirror like the preview
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}
