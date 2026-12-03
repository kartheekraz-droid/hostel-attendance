import { Alert, Spinner } from '../../components/ui';
import type { AppSettings } from '../../lib/types';
import { useApi } from '../../lib/useApi';

function Flag({ on, yes = 'Configured', no = 'Not configured' }: { on: boolean; yes?: string; no?: string }) {
  return <span className={`tag ${on ? 'ok' : 'bad'}`}>{on ? yes : no}</span>;
}

export default function AdminSettings() {
  const st = useApi<AppSettings>('/api/admin/settings');
  if (!st.data) return st.error ? <Alert>{st.error}</Alert> : <Spinner />;
  const s = st.data;
  const map = `https://www.openstreetmap.org/?mlat=${s.campus.latitude}&mlon=${s.campus.longitude}#map=17/${s.campus.latitude}/${s.campus.longitude}`;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">
            These values come from <code>backend/.env</code>. Edit that file and restart the backend to change them.
          </p>
        </div>
      </div>
      <div className="grid-2">
        <section className="card">
          <h2>Attendance rules</h2>
          <dl className="details">
            <dt>Time window</dt>
            <dd>
              {s.window.start_label} – {s.window.end_label} ({s.window.timezone})
            </dd>
            <dt>Location</dt>
            <dd>
              {s.campus.name}
              <br />
              <a href={map} target="_blank" rel="noreferrer">
                {s.campus.latitude.toFixed(6)}, {s.campus.longitude.toFixed(6)} ↗
              </a>
            </dd>
            <dt>Allowed radius</dt>
            <dd>{s.campus.radius_meters} m</dd>
            <dt>Max GPS error</dt>
            <dd>±{s.campus.max_accuracy_meters} m</dd>
            <dt>Face threshold</dt>
            <dd>{s.face_match_threshold} (lower is stricter)</dd>
          </dl>
        </section>
        <section className="card">
          <h2>Integrations</h2>
          <dl className="details">
            <dt>Database</dt>
            <dd>{s.database}</dd>
            <dt>Email (SMTP)</dt>
            <dd>
              <Flag on={s.email_configured} />
            </dd>
            <dt>SMS (Twilio)</dt>
            <dd>
              <Flag on={s.sms_configured} />
            </dd>
            <dt>Parent SMS on absence</dt>
            <dd>
              <Flag on={s.notify_parent_on_absence} yes="On" no="Off" />
            </dd>
            <dt>Daily scheduler</dt>
            <dd>
              <Flag on={s.scheduler_enabled} yes="Running" no="Disabled" />
            </dd>
          </dl>
        </section>
      </div>
    </div>
  );
}
