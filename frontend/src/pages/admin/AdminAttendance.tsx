import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Empty, Spinner, StatusBadge } from '../../components/ui';
import { download, post, put } from '../../lib/api';
import { fmtDate, fmtTime, todayIso } from '../../lib/format';
import type { ActionResult, AttendanceRow, DayStatus } from '../../lib/types';
import { useApi } from '../../lib/useApi';

export default function AdminAttendance() {
  const [day, setDay] = useState(() => todayIso());
  const [year, setYear] = useState('');
  const [filter, setFilter] = useState<'' | DayStatus>('');
  const [search, setSearch] = useState('');
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const params = new URLSearchParams({ day });
  if (year) params.set('year', year);
  const rows = useApi<AttendanceRow[]>(`/api/admin/attendance?${params}`);

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, pending: 0 };
    rows.data?.forEach((r) => c[r.status]++);
    return c;
  }, [rows.data]);

  const visible = (rows.data ?? []).filter(
    (r) =>
      (!filter || r.status === filter) &&
      (!search.trim() ||
        `${r.name} ${r.student_id} ${r.room_number}`.toLowerCase().includes(search.trim().toLowerCase())),
  );

  async function override(r: AttendanceRow, status: 'present' | 'absent') {
    const note = window.prompt(`Mark ${r.name} as ${status.toUpperCase()} for ${fmtDate(day)}.\nReason (optional):`, '');
    if (note === null) return;
    try {
      const updated = await put<AttendanceRow>(`/api/admin/attendance/${r.student_pk}?day=${day}`, { status, note });
      rows.setData((list) => list.map((x) => (x.student_pk === updated.student_pk ? updated : x)));
      setFlash({ kind: 'success', text: `${r.name} marked ${status}.` });
    } catch (err) {
      setFlash({ kind: 'error', text: (err as Error).message });
    }
  }

  async function finalize() {
    if (!window.confirm(`Mark everyone without attendance on ${fmtDate(day)} as ABSENT and notify them and their parents?`))
      return;
    try {
      const r = await post<ActionResult>(`/api/admin/attendance/finalize?day=${day}`);
      setFlash({ kind: 'success', text: r.message });
      rows.reload();
    } catch (err) {
      setFlash({ kind: 'error', text: (err as Error).message });
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Attendance</h1>
          <p className="muted">{fmtDate(day)}</p>
        </div>
        <div className="row">
          <button
            className="btn"
            onClick={() =>
              download(`/api/admin/attendance/export?day=${day}`, `attendance-${day}.csv`).catch((e: Error) =>
                setFlash({ kind: 'error', text: e.message }),
              )
            }
          >
            ⬇ Export CSV
          </button>
          {counts.pending > 0 && (
            <button className="btn btn-dark" onClick={finalize}>
              Mark unmarked as absent
            </button>
          )}
        </div>
      </div>
      {flash && <Alert kind={flash.kind}>{flash.text}</Alert>}

      <div className="toolbar">
        <input type="date" value={day} max={todayIso()} onChange={(e) => e.target.value && setDay(e.target.value)} />
        <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year">
          <option value="">All years</option>
          {[1, 2, 3, 4, 5].map((y) => (
            <option key={y} value={y}>
              Year {y}
            </option>
          ))}
        </select>
        <div className="seg">
          {(['', 'present', 'absent', 'pending'] as const).map((f) => (
            <button key={f || 'all'} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>
              {f === '' ? `All ${rows.data?.length ?? ''}` : `${f[0].toUpperCase()}${f.slice(1)} ${counts[f]}`}
            </button>
          ))}
        </div>
        <input className="search" type="search" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <section className="card flush">
        {rows.error && <Alert>{rows.error}</Alert>}
        {!rows.data ? (
          <Spinner />
        ) : visible.length === 0 ? (
          <Empty>No students.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Year</th>
                  <th>Room</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th className="num">Distance</th>
                  <th>Parent mobile</th>
                  <th>Override</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.student_pk}>
                    <td>
                      <Link to={`/admin/students/${r.student_pk}`}>{r.name}</Link>
                      <div className="muted small">{r.student_id}</div>
                    </td>
                    <td>{r.year}</td>
                    <td>{r.room_number}</td>
                    <td>
                      <StatusBadge status={r.status} />
                      {r.method === 'manual' && <div className="muted small">manual</div>}
                    </td>
                    <td>{r.marked_at && r.status === 'present' ? fmtTime(r.marked_at) : '—'}</td>
                    <td className="num">{r.distance_m !== null ? `${Math.round(r.distance_m)} m` : '—'}</td>
                    <td className="nowrap">{r.parent_phone}</td>
                    <td className="nowrap">
                      {r.status !== 'present' && (
                        <button className="btn btn-xs" onClick={() => override(r, 'present')}>
                          Present
                        </button>
                      )}
                      {r.status !== 'absent' && (
                        <button className="btn btn-xs" onClick={() => override(r, 'absent')}>
                          Absent
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
