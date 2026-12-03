import { useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { Alert } from './ui';
import type { Student, StudentFields } from '../lib/types';

const EMPTY: StudentFields = {
  student_id: '', name: '', year: 1, department: '', room_number: '', email: '', phone: '',
  parent_name: '', parent_phone: '', address: '',
};

interface Props {
  initial?: Student;
  onSubmit: (data: StudentFields & { password?: string }) => Promise<void>;
  onCancel: () => void;
}

export function StudentForm({ initial, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<StudentFields>(() => {
    if (!initial) return EMPTY;
    const { student_id, name, year, department, room_number, email, phone, parent_name, parent_phone, address } = initial;
    return { student_id, name, year, department, room_number, email, phone, parent_name, parent_phone, address };
  });
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof StudentFields>(k: K, v: StudentFields[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(initial || !password ? form : { ...form, password });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const text = (k: keyof StudentFields, label: string, props: InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field">
      <span>{label}</span>
      <input value={String(form[k])} onChange={(e) => set(k, e.target.value as never)} {...props} />
    </label>
  );

  return (
    <form onSubmit={submit} className="form">
      {error && <Alert>{error}</Alert>}
      <div className="form-grid">
        {text('student_id', 'Student ID *', { required: true, placeholder: '2026HST041' })}
        {text('name', 'Full name *', { required: true })}
        <label className="field">
          <span>Year *</span>
          <select value={form.year} onChange={(e) => set('year', Number(e.target.value))}>
            {[1, 2, 3, 4, 5].map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>
        </label>
        {text('department', 'Department', { placeholder: 'CSE' })}
        {text('room_number', 'Room number', { placeholder: 'A-101' })}
        {text('email', 'Email *', { required: true, type: 'email' })}
        {text('phone', 'Student mobile *', { required: true, type: 'tel', placeholder: '+919876543210' })}
        {text('parent_name', 'Parent name')}
        {text('parent_phone', 'Parent mobile *', { required: true, type: 'tel', placeholder: '+919876543210' })}
        {!initial && (
          <label className="field">
            <span>Password (blank = default)</span>
            <input type="text" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
      </div>
      <label className="field">
        <span>Address</span>
        <textarea rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} />
      </label>
      <div className="row end">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : initial ? 'Save changes' : 'Add student'}
        </button>
      </div>
    </form>
  );
}
