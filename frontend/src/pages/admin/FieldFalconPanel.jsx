// oramara/frontend/src/pages/admin/FieldFalconPanel.jsx
// FieldFalcon sign ups from the website: how many joined, how many have a map, who asked for Pro.
// Click a club to open its account page, where Pro can be switched on with Mark as paying.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';

const MAP = {
  pending: 'Waiting',
  running: 'Being made',
  ready: 'Ready',
  queued: 'Held by the daily cap',
  needs_review: 'Needs a look',
  failed: 'Failed'
};
const SPORT = { gaa: 'GAA', soccer: 'Soccer', rugby: 'Rugby', golf: 'Golf', other: 'Other' };
const PLAN = { pro: 'Pro', club: 'Club and Course', full_year: 'Full year' };
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' }) : '');

export default function FieldFalconPanel() {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(true);

  useEffect(() => {
    api('/portal-admin/fieldfalcon').then(setD).catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!d) return null;
  const t = d.totals;

  return (
    <section className="ffa">
      <div className="ffa-head">
        <div>
          <h2>FieldFalcon sign ups</h2>
          <p className="muted small">People who made a free account on the FieldFalcon site. Asked for Pro means they pressed Upgrade: get in touch, then press Mark as paying on their club page.</p>
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => setOpen((o) => !o)}>{open ? 'Hide list' : 'Show list'}</button>
      </div>
      <div className="ffa-kpis">
        <span><strong>{t.signups}</strong> sign ups</span>
        <span><strong>{t.thisWeek}</strong> this week</span>
        <span><strong>{t.withMap}</strong> with a map</span>
        <span className={t.askedPro ? 'hot' : ''}><strong>{t.askedPro}</strong> asked for Pro</span>
        <span><strong>{t.paying}</strong> paying</span>
      </div>

      {open &&
        (d.rows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Club or course</th>
                  <th>Person</th>
                  <th>Free map</th>
                  <th>Score</th>
                  <th>Plan</th>
                  <th>Last log in</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r) => (
                  <tr key={r.lead_id}>
                    <td>
                      <Link to={`/admin/club/${r.lead_id}`}>{r.club}</Link>
                      <div className="muted small">{SPORT[r.type] || r.type} · joined {day(r.created_at)}</div>
                    </td>
                    <td className="small">
                      {r.name}
                      <div className="muted">{r.email}</div>
                    </td>
                    <td className="small">
                      {r.map_status ? <span className={`free-status free-${r.map_status}`}>{MAP[r.map_status] || r.map_status}</span> : <span className="muted">Not added yet</span>}
                      {r.map_status === 'needs_review' && (
                        <div><Link to={`/admin/analysis/${r.lead_id}`}>Analyse by hand</Link></div>
                      )}
                    </td>
                    <td>{r.score ?? <span className="muted">none</span>}</td>
                    <td className="small">
                      {r.status === 'active' ? (
                        <span className="tr-chip green">Paying</span>
                      ) : r.upgrade_requested_at ? (
                        <span className="tr-chip gold">Asked for {PLAN[r.upgrade_plan] || 'Pro'} {day(r.upgrade_requested_at)}</span>
                      ) : (
                        'Free'
                      )}
                    </td>
                    <td className="small muted">{day(r.last_login)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted small">No sign ups yet.</p>
        ))}
    </section>
  );
}
