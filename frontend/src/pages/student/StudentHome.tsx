import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Empty, Spinner, StatusBadge } from '../../components/ui';
import { fmtDate, fmtDateTime, fmtDuration, fmtTime, percent, setDisplayTimeZone, yearLabel } from '../../lib/format';
import type { AttendanceRecord, StudentMe } from '../../lib/types';
import { useApi } from '../../lib/useApi';
import { useCountdown } from '../../lib/useCountdown';

export default function StudentHome() {
  const me = useApi<StudentMe>('/api/student/me');
  const history = useApi<AttendanceRecord[]>('/api/student/attendance');
  const cd = useCountdown(me.data?.window);
  const { reload } = me;

  useEffect(() => {
    if (me.data) setDisplayTimeZone(me.data.window.timezone);
  }, [me.data]);

  // refresh status when the window opens/closes
  const crossed = me.data ? cd.isOpen !== me.data.window.is_open : false;
  useEffect(() => {
    if (crossed) reload();
  }, [crossed, reload]);

  if (!me.data) return me.error ? <Alert>{me.error}</Alert> : <Spinner />;
  const s = me.data;
  const total = s.present_days + s.absent_days;

  return (
    <div className="stack">
      <section className="card hello">
        <div>
          <h1>Hi, {s.name.split(' ')[0]} 👋</h1>
          <p className="muted">
            {s.student_id} · {yearLabel(s.year)} · {s.department} · Room {s.room_number || '—'}
          </p>
        </div>
      </section>

      <section className={`card today today-${s.today_status}`}>
        <div className="today-head">
          <h2>Tonight's attendance</h2>
          <StatusBadge status={s.today_status} />
        </div>
        <p className="window-line">
          Window: <b>{s.window.start_label} – {s.window.end_label}</b> · within {s.campus.radius_meters} m of{' '}
          {s.campus.name}
        </p>

        {s.today_status === 'present' && s.today_record && (
          <Alert kind="success">
            ✅ Marked present at {fmtTime(s.today_record.marked_at)}
            {s.today_record.distance_m !== null && ` · ${Math.round(s.today_record.distance_m)} m from the block`}
          </Alert>
        )}

        {s.today_status === 'absent' && (
          <Alert kind="error">
            You were marked absent tonight{s.today_record?.note ? ` – ${s.today_record.note}` : ''}. Contact the
            hostel office if this is a mistake.
          </Alert>
        )}

        {s.today_status === 'pending' && !s.face_enrolled && (
          <>
            <Alert kind="warn">Register your face once before you can mark attendance.</Alert>
            <Link to="/student/enroll" className="btn btn-primary btn-lg btn-block">
              Register my face
            </Link>
          </>
        )}

        {s.today_status === 'pending' && s.face_enrolled && (
          <>
            {cd.isOpen ? (
              <p className="countdown open">
                Open now · closes in <b>{fmtDuration(cd.secondsToClose)}</b>
              </p>
            ) : (
              <p className="countdown">
                Opens in <b>{fmtDuration(cd.secondsToOpen)}</b>
              </p>
            )}
            {cd.isOpen ? (
              <Link to="/student/scan" className="btn btn-primary btn-lg btn-block">
                📷 Scan face & mark attendance
              </Link>
            ) : (
              <button className="btn btn-lg btn-block" disabled>
                Scanning opens at {s.window.start_label}
              </button>
            )}
          </>
        )}
      </section>

      <section className="grid-3">
        <div className="mini-stat">
          <b>{s.present_days}</b>
          <span>Present</span>
        </div>
        <div className="mini-stat">
          <b>{s.absent_days}</b>
          <span>Absent</span>
        </div>
        <div className="mini-stat">
          <b>{percent(s.present_days, total)}%</b>
          <span>Attendance</span>
        </div>
      </section>

      <section className="card">
        <h2>My details</h2>
        <dl className="details">
          <dt>Email</dt>
          <dd>{s.email}</dd>
          <dt>Phone</dt>
          <dd>{s.phone}</dd>
          <dt>Parent</dt>
          <dd>
            {s.parent_name} · {s.parent_phone}
          </dd>
          <dt>Address</dt>
          <dd>{s.address}</dd>
          <dt>Face</dt>
          <dd>{s.face_enrolled ? `Registered on ${fmtDateTime(s.face_enrolled_at)}` : 'Not registered'}</dd>
        </dl>
      </section>

      <section className="card">
        <h2>Recent history</h2>
        {!history.data ? (
          <Spinner />
        ) : history.data.length === 0 ? (
          <Empty>No attendance records yet.</Empty>
        ) : (
          <ul className="history">
            {history.data.map((a) => (
              <li key={a.date}>
                <span>{fmtDate(a.date)}</span>
                <span className="muted">{a.status === 'present' ? fmtTime(a.marked_at) : a.method === 'manual' ? 'set by admin' : ''}</span>
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
