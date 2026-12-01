// oramara/frontend/src/fieldfalcon/FFDashboard.jsx
// The FieldFalcon account home: the latest health map with its score, the season month by month
// (free months open, the rest of the year locked) and the Pro features waiting to be unlocked.
// Accounts with no map yet see the usual portal home, which offers "Add my pitch".
import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import BeforeAfter from '../components/BeforeAfter.jsx';
import { monthLabel } from '../components/NdviChart.jsx';
import PortalHome from '../pages/portal/PortalHome.jsx';
import { portalApi, session, track } from '../pages/portal/portalApi.js';
import { FF_PLANS } from '../config/fieldfalcon.js';
import './ff.css';

const PRO = FF_PLANS.find((p) => p.id === 'pro');

const PRO_FEATURES = [
  { title: 'Every month of the year', text: 'Step through 12 months of satellite maps and see the whole season.' },
  { title: 'Stress alerts', text: 'A heads up when part of your surface starts to fall behind the rest.' },
  { title: 'More pitches', text: 'Map up to 5 pitches or holes, side by side.' },
  { title: 'Printable PDF reports', text: 'Clean reports for committee meetings, sponsors and grants.' }
];

const tone = (s) => (s >= 80 ? 'green' : s >= 65 ? 'gold' : 'red');
const word = (s) => (s >= 80 ? 'Strong' : s >= 65 ? 'Fair' : 'Needs work');

// The months before the first free one, oldest first
function monthsBefore(first, count) {
  if (!first || count <= 0) return [];
  const [y, m] = first.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

export default function FFDashboard() {
  const ctx = useOutletContext();
  const { me } = ctx;
  const latest = me.reports[0];
  const [data, setData] = useState(null);
  const [requested, setRequested] = useState(Boolean(me.access?.upgradeRequestedAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!latest) return;
    portalApi(`/reports/${latest.id}?session=${session}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [latest?.id]);

  async function upgrade(where) {
    setBusy(true);
    track('upgrade_click', { where }, latest?.id);
    try {
      await portalApi('/upgrade', { method: 'POST', body: { plan: 'pro' } });
      setRequested(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  if (!latest) return <PortalHome />;

  const first = (me.user.name || '').split(' ')[0];
  const pro = me.access?.status === 'active';
  const months = data?.months || [];
  const ghosts = pro ? [] : monthsBefore(months[0]?.month, Math.max(0, 12 - months.length));
  const images = data?.images;
  const date = new Date(latest.created_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' });

  const UpgradeCta = ({ where, label = `Upgrade to Pro, €${PRO.price} a month` }) =>
    requested ? (
      <span className="ffd-requested">✓ Asked for Pro. We will be in touch within one working day.</span>
    ) : (
      <button type="button" className="ff-btn ff-btn-turf" onClick={() => upgrade(where)} disabled={busy}>
        {busy ? 'Sending...' : label}
      </button>
    );

  return (
    <div className="ff ffd">
      <div className="ffd-head">
        <div>
          <h1>{first ? `Hello ${first}` : 'Your turf'}</h1>
          <p className="ff-muted">
            {me.club.name} · {pro ? 'Pro plan' : 'Free plan'}
          </p>
        </div>
        {!pro && <UpgradeCta where="header" />}
      </div>
      {error && <p className="ff-auth-error">{error}</p>}

      <section className="ffd-main">
        <div className="ffd-map ff-card">
          {images?.original && images?.heatmap ? (
            <div className="pitch-ba ffd-ba">
              <BeforeAfter before={images.original} after={images.heatmap} beforeLabel="Photo" afterLabel="Health map" />
            </div>
          ) : (
            <div className="ffd-map-wait">{data ? 'No map image for this report' : 'Loading your map...'}</div>
          )}
          <p className="ffd-note">Drag to compare. {latest.label || 'Main pitch'}, report of {date}.</p>
        </div>

        <aside className="ffd-score ff-card">
          <span className="ff-stat-label">Health score</span>
          <p className={`ffd-big ${tone(latest.score)}`}>
            {latest.score}
            <small>/100</small>
          </p>
          <span className={`ffd-word ${tone(latest.score)}`}>{word(latest.score)}</span>
          <div className="bar">
            <span style={{ width: `${latest.healthy_pct}%` }} />
            <span style={{ width: `${Math.max(0, 100 - latest.healthy_pct - latest.stressed_pct)}%` }} />
            <span style={{ width: `${latest.stressed_pct}%` }} />
          </div>
          <p className="ff-muted ffd-split">
            {latest.healthy_pct}% strong · {latest.stressed_pct}% thin
          </p>
          <Link to={`/portal/report/${latest.id}`} className="ff-btn ff-btn-dark">Open full report</Link>
          <p className="ff-muted ffd-small">Weak spots, likely causes and your care plan are in the full report.</p>
        </aside>
      </section>

      <section className="ffd-season ff-card">
        <div className="ffd-season-head">
          <div>
            <h2>Your season from space</h2>
            <p className="ff-muted">
              {pro
                ? 'Every month of satellite readings for your pitch.'
                : `Your free plan shows the last ${months.length || 3} months. The rest of the year is in Pro.`}
            </p>
          </div>
          <Link to={`/portal/report/${latest.id}#month-by-month`} className="ffd-link">Step through the months</Link>
        </div>
        <div className="ffd-months">
          {ghosts.map((ym) => (
            <button key={ym} type="button" className="ffd-month locked" onClick={() => upgrade('month_tile')} disabled={requested || busy} title="In Pro">
              <strong>{monthLabel(ym).split(' ')[0]}</strong>
              <small>{ym.slice(0, 4)}</small>
              <span className="ffd-lock" aria-hidden="true">🔒</span>
            </button>
          ))}
          {months.map((m) => (
            <Link key={m.month} to={`/portal/report/${latest.id}#month-by-month`} className="ffd-month">
              <strong>{monthLabel(m.month).split(' ')[0]}</strong>
              <small>{m.month.slice(0, 4)}</small>
              <span className={`ffd-dot ${m.clear ? (m.ndvi >= 0.75 ? 'green' : m.ndvi >= 0.6 ? 'gold' : 'red') : 'grey'}`} aria-hidden="true" />
              <small>{m.clear ? m.ndvi.toFixed(2) : 'Cloud'}</small>
            </Link>
          ))}
          {!data && !error && <span className="ff-muted">Loading months...</span>}
        </div>
      </section>

      {!pro && (
        <section className="ffd-pro">
          <div className="ffd-pro-head">
            <div>
              <span className="ff-pro-tag">Pro</span>
              <h2>Keep an eye on it all season</h2>
              <p>€{PRO.price} a month. Cancel any time.</p>
            </div>
            <UpgradeCta where="pro_panel" label="Upgrade to Pro" />
          </div>
          <div className="ffd-pro-grid">
            {PRO_FEATURES.map((f) => (
              <div key={f.title} className="ffd-pro-item">
                <span className="ffd-lock" aria-hidden="true">🔒</span>
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
