import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StudentForm } from '../../components/StudentForm';
import { Alert, Empty, Modal, Spinner, StatusBadge } from '../../components/ui';
import { del, post, put } from '../../lib/api';
import { fmtDate, fmtDateTime, fmtTime, percent, yearLabel } from '../../lib/format';
import type { ActionResult, Student, StudentDetail } from '../../lib/types';
import { useApi } from '../../lib/useApi';

export default function AdminStudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const st = useApi<StudentDetail>(`/api/admin/students/${id}`);
  const [editing, setEditing] = useState(false);
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function action(fn: () => Promise<ActionResult>, confirmText: string) {
    if (!window.confirm(confirmText)) return;
    try {
      const r = await fn();
      setFlash({ kind: 'success', text: r.message });
      st.reload();
    } catch (err) {
      setFlash({ kind: 'error', text: (err as Error).message });
    }
  }

  if (!st.data) return st.error ? <Alert>{st.error}</Alert> : <Spinner />;
  const s = st.data;
  const total = s.present_days + s.absent_days;

  return (
    <div className="stack">
      <Link to="/admin/students" className="back-link">
        ← All students
      </Link>
      <div className="page-head">
        <div>
          <h1>{s.name}</h1>
          <p className="muted">
            {s.student_id} · {yearLabel(s.year)} · {s.department}
          </p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button
            className="btn btn-danger"
            onClick={async () => {
              if (!window.confirm(`Delete ${s.name} and all attendance records? This cannot be undone.`)) return;
              try {
                await del<ActionResult>(`/api/admin/students/${s.id}`);
                navigate('/admin/students');
              } catch (err) {
                setFlash({ kind: 'error', text: (err as Error).message });
              }
            }}
          >
            Delete
          </button>
        </div>
      </div>
      {flash && <Alert kind={flash.kind}>{flash.text}</Alert>}

      <div className="grid-2">
        <section className="card">
          <h2>Student details</h2>
          <dl className="details">
            <dt>Student ID</dt>
            <dd>{s.student_id}</dd>
            <dt>Name</dt>
            <dd>{s.name}</dd>
            <dt>Year</dt>
            <dd>{yearLabel(s.year)}</dd>
            <dt>Room</dt>
            <dd>{s.room_number || '—'}</dd>
            <dt>Student mobile</dt>
            <dd>
              <a href={`tel:${s.phone}`}>{s.phone}</a>
            </dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${s.email}`}>{s.email}</a>
            </dd>
            <dt>Parent</dt>
            <dd>{s.parent_name || '—'}</dd>
            <dt>Parent mobile</dt>
            <dd>
              <a href={`tel:${s.parent_phone}`}>{s.parent_phone}</a>
            </dd>
            <dt>Address</dt>
            <dd>{s.address || '—'}</dd>
          </dl>
          <div className="row">
            <button
              className="btn btn-sm"
              onClick={() =>
                action(
                  () => post<ActionResult>(`/api/admin/students/${s.id}/reset-password`),
                  `Reset ${s.name}'s password to the default student password?`,
                )
              }
            >
              Reset password
            </button>
          </div>
        </section>

        <section className="card">
          <h2>Registered face</h2>
          {s.face_enrolled ? (
            <>
              {s.face_photo ? (
                <img className="face-photo" src={s.face_photo} alt={`Registered face of ${s.name}`} />
              ) : (
                <p className="muted">Face registered (no photo stored).</p>
              )}
              <p className="muted small">Registered {fmtDateTime(s.face_enrolled_at)}</p>
              <button
                className="btn btn-sm btn-danger-ghost"
                onClick={() =>
                  action(
                    () => post<ActionResult>(`/api/admin/students/${s.id}/reset-face`),
                    `Clear ${s.name}'s registered face? They will have to register again.`,
                  )
                }
              >
                Reset face registration
              </button>
            </>
          ) : (
            <Empty>Not registered yet. The student registers on first login.</Empty>
          )}
          <div className="grid-3 mt">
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
              <span>Rate</span>
            </div>
          </div>
        </section>
      </div>

      <section className="card flush">
        <h2 className="pad">Attendance history</h2>
        {s.attendance.length === 0 ? (
          <Empty>No records.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Time</th>
                  <th>Method</th>
                  <th className="num">Distance</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {s.attendance.map((a) => (
                  <tr key={a.date}>
                    <td className="nowrap">{fmtDate(a.date)}</td>
                    <td>
                      <StatusBadge status={a.status} />
                    </td>
                    <td>{fmtTime(a.marked_at)}</td>
                    <td>{a.method}</td>
                    <td className="num">{a.distance_m !== null ? `${Math.round(a.distance_m)} m` : '—'}</td>
                    <td className="muted">{a.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <Modal title={`Edit ${s.name}`} onClose={() => setEditing(false)}>
          <StudentForm
            initial={s}
            onCancel={() => setEditing(false)}
            onSubmit={async (data) => {
              await put<Student>(`/api/admin/students/${s.id}`, data);
              setEditing(false);
              setFlash({ kind: 'success', text: 'Student updated.' });
              st.reload();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
