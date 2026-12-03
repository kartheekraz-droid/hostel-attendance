import { useCallback, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { FaceCamera, type FaceCapture } from '../../components/FaceCamera';
import { Alert, Spinner } from '../../components/ui';
import { post } from '../../lib/api';
import { fmtTime } from '../../lib/format';
import { getBestPosition, haversineMeters, type Fix } from '../../lib/geo';
import type { MarkResult, StudentMe } from '../../lib/types';
import { useApi } from '../../lib/useApi';

type Step = 'locate' | 'scan' | 'done';

export default function StudentScan() {
  const me = useApi<StudentMe>('/api/student/me');
  const [step, setStep] = useState<Step>('locate');
  const [fix, setFix] = useState<Fix | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MarkResult | null>(null);

  const campus = me.data?.campus;
  const dist = fix && campus ? haversineMeters(fix.latitude, fix.longitude, campus.latitude, campus.longitude) : null;
  const inside = dist !== null && campus ? dist <= campus.radius_meters : false;
  const accurate = fix && campus ? fix.accuracy <= campus.max_accuracy_meters : false;

  async function locate() {
    setLocating(true);
    setGeoError(null);
    try {
      setFix(await getBestPosition());
    } catch (err) {
      setGeoError((err as Error).message);
    } finally {
      setLocating(false);
    }
  }

  const onCapture = useCallback(
    async (c: FaceCapture) => {
      if (!fix) return;
      setBusy(true);
      try {
        // get a fresh location right before submitting
        const latest = await getBestPosition(8_000).catch(() => fix);
        const res = await post<MarkResult>('/api/student/attendance/mark', {
          descriptor: c.descriptor,
          latitude: latest.latitude,
          longitude: latest.longitude,
          accuracy: latest.accuracy,
        });
        setResult(res);
        setStep('done');
      } finally {
        setBusy(false);
      }
    },
    [fix],
  );

  if (!me.data) return me.error ? <Alert>{me.error}</Alert> : <Spinner />;
  const s = me.data;
  if (!s.face_enrolled) return <Navigate to="/student/enroll" replace />;

  if (step === 'done' && result) {
    return (
      <div className="stack">
        <section className="card result-card">
          <div className="result-icon">✅</div>
          <h1>You're marked present</h1>
          <p>
            {fmtTime(result.marked_at)} · {Math.round(result.distance_m)} m from {s.campus.name}
          </p>
          <Link to="/student" className="btn btn-primary btn-lg btn-block">
            Done
          </Link>
        </section>
      </div>
    );
  }

  if (s.today_status !== 'pending') return <Navigate to="/student" replace />;

  return (
    <div className="stack">
      <Link to="/student" className="back-link">
        ← Back
      </Link>
      {!s.window.is_open && (
        <Alert kind="warn">
          Attendance is open only between {s.window.start_label} and {s.window.end_label}.
        </Alert>
      )}

      <ol className="steps">
        <li className={step === 'locate' ? 'active' : 'done'}>1. Location</li>
        <li className={step === 'scan' ? 'active' : ''}>2. Face scan</li>
      </ol>

      {step === 'locate' && (
        <section className="card">
          <h1>Check your location</h1>
          <p className="muted">
            You must be within <b>{s.campus.radius_meters} m</b> of {s.campus.name}. Turn on GPS / precise location.
          </p>
          {geoError && <Alert>{geoError}</Alert>}
          {fix && dist !== null && (
            <div className={`geo-box ${inside && accurate ? 'ok' : 'bad'}`}>
              <div className="geo-dist">{Math.round(dist)} m</div>
              <div>from {s.campus.name}</div>
              <div className="muted">GPS accuracy ±{Math.round(fix.accuracy)} m</div>
              {!inside && <b>You are outside the allowed area.</b>}
              {inside && !accurate && <b>GPS signal is weak – move near a window and retry.</b>}
            </div>
          )}
          <div className="row">
            <button className="btn btn-lg" onClick={locate} disabled={locating}>
              {locating ? 'Getting location…' : fix ? 'Retry location' : '📍 Get my location'}
            </button>
            {fix && inside && accurate && (
              <button className="btn btn-primary btn-lg" onClick={() => setStep('scan')}>
                Continue →
              </button>
            )}
          </div>
        </section>
      )}

      {step === 'scan' && (
        <section className="card">
          <h1>Scan your face</h1>
          <p className="muted">Look straight at the camera. Only your face should be visible.</p>
          <FaceCamera actionLabel="Scan & mark present" busy={busy} onCapture={onCapture} />
          <button className="btn btn-ghost btn-block" onClick={() => setStep('locate')}>
            ← Back to location
          </button>
        </section>
      )}
    </div>
  );
}
