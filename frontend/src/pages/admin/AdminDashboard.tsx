import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { TrendChart } from '../../components/TrendChart';
import { Alert, Empty, Spinner, StatCard } from '../../components/ui';
import { fmtDate, fmtDuration, fmtTime, percent, setDisplayTimeZone, yearLabel } from '../../lib/format';
import type { Dashboard } from '../../lib/types';
import { useApi } from '../../lib/useApi';
import { useCountdown } from '../../lib/useCountdown';

export default function AdminDashboard() {
  const dash = useApi<Dashboard>('/api/admin/dashboard');
  const cd = useCountdown(dash.data?.window);
  const { reload } = dash;

  useEffect(() => {
    if (dash.data) setDisplayTimeZone(dash.data.window.timezone);
  }, [dash.data]);

  // live refresh every 30 s while the window is open
  useEffect(() => {
    if (!cd.isOpen) return;
    const id = setInterval(reload, 30_000);
    return () => clearInterval(id);
  }, [cd.isOpen, reload]);

  if (!dash.data) return dash.error ? <Alert>{dash.error}</Alert> : <Spinner />;
  const d = dash.data;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">{fmtDate(d.date)}</p>
        </div>
        <div className={`window-pill ${cd.isOpen ? 'open' : ''}`}>
          {cd.isOpen
            ? `● Window open · closes in ${fmtDuration(cd.secondsToClose)}`
            : `Window ${d.window.start_label}–${d.window.end_label} · opens in ${fmtDuration(cd.secondsToOpen)}`}
        </div>
      </div>

      <div className="stats">
        <StatCard label="Total students" value={d.total_students} hint={`${d.enrolled_faces} faces registered`} />
        <StatCard label="Present" value={d.present} hint={`${percent(d.present, d.total_students)}% of students`} tone="present" />
        <StatCard label="Absent" value={d.absent} tone="absent" />
        <StatCard label="Not marked yet" value={d.pending} tone="pending" />
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>Last 14 days</h2>
          <TrendChart data={d.trend} />
        </section>
        <section className="card">
          <h2>Today by year</h2>
          <ul className="year-bars">
            {d.by_year.map((y) => (
              <li key={y.year}>
                <span>{yearLabel(y.year)}</span>
                <div className="bar-track" aria-hidden>
                  <div className="bar-fill" style={{ width: `${percent(y.present, y.total)}%` }} />
                </div>
                <span className="num">
                  {y.present}/{y.total}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Latest check-ins</h2>
          <Link to="/admin/attendance" className="btn btn-sm">
            View all →
          </Link>
        </div>
        {d.recent.length === 0 ? (
          <Empty>No one has marked attendance yet today.</Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Student</th>
                <th>Room</th>
                <th className="num">Distance</th>
              </tr>
            </thead>
            <tbody>
              {d.recent.map((r) => (
                <tr key={r.student_pk}>
                  <td>{fmtTime(r.marked_at)}</td>
                  <td>
                    <Link to={`/admin/students/${r.student_pk}`}>{r.name}</Link>
                    <div className="muted small">{r.student_id}</div>
                  </td>
                  <td>{r.room_number}</td>
                  <td className="num">{r.distance_m !== null ? `${Math.round(r.distance_m)} m` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
