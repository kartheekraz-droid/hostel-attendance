import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

function Brand() {
  return (
    <Link to="/" className="brand">
      <img src="/favicon.svg" alt="" width={30} height={30} />
      <span>Hostel Attendance</span>
    </Link>
  );
}

export function StudentShell({ children }: { children: ReactNode }) {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="student-shell">
      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          <span className="who">{session?.name}</span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              logout();
              navigate('/student/login');
            }}
          >
            Log out
          </button>
        </div>
      </header>
      <main className="student-main">{children}</main>
    </div>
  );
}

const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: '▦', end: true },
  { to: '/admin/students', label: 'Students', icon: '👥', end: false },
  { to: '/admin/attendance', label: 'Attendance', icon: '✓', end: false },
  { to: '/admin/notifications', label: 'Notifications', icon: '✉', end: false },
  { to: '/admin/settings', label: 'Settings', icon: '⚙', end: false },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <div className={`admin-shell ${open ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <Brand />
        <nav>
          {ADMIN_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setOpen(false)}>
              <span className="nav-icon" aria-hidden>
                {l.icon}
              </span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who">{session?.name}</div>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              logout();
              navigate('/admin/login');
            }}
          >
            Log out
          </button>
        </div>
      </aside>
      <div className="admin-body">
        <header className="admin-topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
            ☰
          </button>
          <span className="admin-title">Admin Portal</span>
        </header>
        <main className="admin-main">{children}</main>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
    </div>
  );
}
