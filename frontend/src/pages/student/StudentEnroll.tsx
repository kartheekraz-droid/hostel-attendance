import { useCallback, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FaceCamera, type FaceCapture } from '../../components/FaceCamera';
import { Alert, Spinner } from '../../components/ui';
import { post } from '../../lib/api';
import type { StudentMe } from '../../lib/types';
import { useApi } from '../../lib/useApi';

export default function StudentEnroll() {
  const me = useApi<StudentMe>('/api/student/me');
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const onCapture = useCallback(
    async (c: FaceCapture) => {
      setBusy(true);
      try {
        await post<StudentMe>('/api/student/face/enroll', { descriptor: c.descriptor, photo: c.photo });
        navigate('/student', { replace: true });
      } finally {
        setBusy(false);
      }
    },
    [navigate],
  );

  if (!me.data) return me.error ? <Alert>{me.error}</Alert> : <Spinner />;
  if (me.data.face_enrolled) return <Navigate to="/student" replace />;

  return (
    <div className="stack">
      <Link to="/student" className="back-link">
        ← Back
      </Link>
      <section className="card">
        <h1>Register your face</h1>
        <p className="muted">
          This is done only once. Remove mask/sunglasses, face the camera in good light and keep only your face in the
          frame. Your photo is shown to the hostel admin for verification.
        </p>
        <FaceCamera actionLabel="Register my face" busy={busy} onCapture={onCapture} />
      </section>
    </div>
  );
}
