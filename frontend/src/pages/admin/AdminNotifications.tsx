import { useState } from 'react';
import { Alert, Empty, Spinner } from '../../components/ui';
import { post } from '../../lib/api';
import { fmtDateTime } from '../../lib/format';
import type { ActionResult, NotificationLog } from '../../lib/types';
import { useApi } from '../../lib/useApi';

const KIND_LABEL: Record<string, string> = {
  reminder: 'Reminder',
  final_reminder: 'Last-call reminder',
  absent: 'Absent notice',
  absent_parent: 'Parent alert',
};

export default function AdminNotifications() {
  const logs = useApi<NotificationLog[]>('/api/admin/notifications?limit=300');
  const [flash, setFlash] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendNow() {
    if (!window.confirm('Send the attendance reminder (email + SMS) now to every student not yet marked today?')) return;
    setBusy(true);
    try {
      const r = await post<ActionResult>('/api/admin/notifications/send-reminders');
      setFlash({ kind: 'success', text: r.message });
      logs.reload();
    } catch (err) {
      setFlash({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const simulated = logs.data?.some((l) => l.status === 'simulated');

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Notifications</h1>
          <p className="muted">Reminders go out automatically at the window start and 15 minutes before it closes.</p>
        </div>
        <button className="btn btn-primary" onClick={sendNow} disabled={busy}>
          {busy ? 'Sending…' : '✉ Send reminder now'}
        </button>
      </div>
      {flash && <Alert kind={flash.kind}>{flash.text}</Alert>}
      {simulated && (
        <Alert kind="info">
          Messages marked <b>simulated</b> were only logged because SMTP / Twilio keys are not set. Add them in{' '}
          <code>backend/.env</code> to send real emails and SMS.
        </Alert>
      )}
      <section className="card flush">
        {!logs.data ? (
          <Spinner />
        ) : logs.data.length === 0 ? (
          <Empty>No notifications sent yet.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Type</th>
                  <th>Channel</th>
                  <th>Recipient</th>
                  <th>Status</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {logs.data.map((l) => (
                  <tr key={l.id}>
                    <td className="nowrap">{fmtDateTime(l.created_at)}</td>
                    <td>{KIND_LABEL[l.kind] ?? l.kind}</td>
                    <td>{l.channel.toUpperCase()}</td>
                    <td>{l.recipient}</td>
                    <td>
                      <span className={`tag ${l.status === 'sent' ? 'ok' : l.status === 'failed' ? 'bad' : ''}`}>{l.status}</span>
                    </td>
                    <td className="muted small">{l.detail}</td>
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
