import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router-dom';
import { StudentForm } from '../../components/StudentForm';
import { Alert, Empty, Modal, Spinner } from '../../components/ui';
import { post } from '../../lib/api';
import type { Student } from '../../lib/types';
import { useApi } from '../../lib/useApi';

export default function AdminStudents() {
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const q = useDeferredValue(search);
  const params = new URLSearchParams();
  if (q.trim()) params.set('search', q.trim());
  if (year) params.set('year', year);
  const list = useApi<Student[]>(`/api/admin/students?${params}`);
  const [adding, setAdding] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Students</h1>
          <p className="muted">{list.data ? `${list.data.length} student(s)` : ' '}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          + Add student
        </button>
      </div>
      {flash && <Alert kind="success">{flash}</Alert>}

      <div className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="Search name, ID, phone, email, room…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter by year">
          <option value="">All years</option>
          {[1, 2, 3, 4, 5].map((y) => (
            <option key={y} value={y}>
              Year {y}
            </option>
          ))}
        </select>
      </div>

      <section className="card flush">
        {list.error && <Alert>{list.error}</Alert>}
        {!list.data ? (
          <Spinner />
        ) : list.data.length === 0 ? (
          <Empty>No students match.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID number</th>
                  <th>Name</th>
                  <th>Year</th>
                  <th>Room</th>
                  <th>Student mobile</th>
                  <th>Email</th>
                  <th>Parent mobile</th>
                  <th>Address</th>
                  <th>Face</th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link to={`/admin/students/${s.id}`}>{s.student_id}</Link>
                    </td>
                    <td>
                      <Link to={`/admin/students/${s.id}`}>{s.name}</Link>
                      <div className="muted small">{s.department}</div>
                    </td>
                    <td>{s.year}</td>
                    <td>{s.room_number}</td>
                    <td className="nowrap">{s.phone}</td>
                    <td>{s.email}</td>
                    <td className="nowrap">{s.parent_phone}</td>
                    <td className="address">{s.address}</td>
                    <td>{s.face_enrolled ? <span className="tag ok">Registered</span> : <span className="tag">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {adding && (
        <Modal title="Add student" onClose={() => setAdding(false)}>
          <StudentForm
            onCancel={() => setAdding(false)}
            onSubmit={async (data) => {
              const s = await post<Student>('/api/admin/students', data);
              setAdding(false);
              setFlash(`Added ${s.name} (${s.student_id}).`);
              list.reload();
            }}
          />
        </Modal>
      )}
    </div>
  );
}
