import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui';
import { useAuth } from '../lib/auth';
import type { Role } from '../lib/types';

export default function Login({ role }: { role: Role }) {
  const { session, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session?.role === role) return <Navigate to={`/${role}`} replace />;

  const isStudent = role === 'student';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(role, username, password);
      navigate(`/${role}`, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <Link to="/" className="back-link">
          ← Back
        </Link>
        <div className="auth-icon">{isStudent ? '🎓' : '🛡️'}</div>
        <h1>{isStudent ? 'Student login' : 'Admin login'}</h1>
        <p className="muted">
          {isStudent ? 'Use the Student ID and password given by the hostel office.' : 'Hostel staff access only.'}
        </p>
        {error && <Alert>{error}</Alert>}
        <label className="field">
          <span>{isStudent ? 'Student ID' : 'Username'}</span>
          <input
            autoFocus
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={isStudent ? 'e.g. 2026HST001' : 'admin'}
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="demo-creds">
          Demo: {isStudent ? <code>2026HST001</code> : <code>admin</code>} /{' '}
          <code>{isStudent ? 'Student@123' : 'Admin@123'}</code>
        </p>
      </form>
    </div>
  );
}
