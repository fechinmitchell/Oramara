// oramara/frontend/src/fieldfalcon/FFDashboard.jsx
// The FieldFalcon account home: the latest health map with its score, the month a Free account can open
// (vigour from space, the rain that fell, the average temperature and care tips) and the rest of the year
// shown locked. Tapping a locked month opens the Pro offer. Pro accounts can open every month.
// Accounts with no map yet see the usual portal home, which offers "Add my pitch".
import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import BeforeAfter from '../components/BeforeAfter.jsx';
import { monthLabel } from '../components/NdviChart.jsx';
import PortalHome from '../pages/portal/PortalHome.jsx';
import { portalApi, session, track } from '../pages/portal/portalApi.js';
import { FF_PLANS } from '../config/fieldfalcon.js';
import { healthScore, meterPosition, rainWord, tipsFor, vigourWord } from '../config/turfTips.js';
import './ff.css';

const PRO = FF_PLANS.find((p) => p.id === 'pro');

const PRO_FEATURES = [
  { title: 'Every month of the year', text: 'Step through 12 months of satellite maps, rain and tips for the whole season.' },
  { title: 'Stress alerts', text: 'A heads up when part of your surface starts to fall behind the rest.' },
  { title: 'More pitches', text: 'Map up to 5 pitches or holes, side by side.' },
  { title: 'Printable PDF reports', text: 'Clean reports for committee meetings, sponsors and grants.' }
];

const tone = (s) => (s >= 80 ? 'green' : s >= 65 ? 'gold' : 'red');
const word = (s) => (s >= 80 ? 'Strong' : s >= 65 ? 'Fair' : 'Needs work');

// The twelve months up to and including this one, oldest first
function lastTwelve() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

const daysIn = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

export default function FFDashboard() {
  const ctx = useOutletContext();
  const { me } = ctx;
  const latest = me.reports[0];
  const [data, setData] = useState(null);
  const [weather, setWeather] = useState({});
  const [picked, setPicked] = useState(null);
  const [offer, setOffer] = useState(null); // the locked month someone tapped
  const [requested, setRequested] = useState(Boolean(me.access?.upgradeRequestedAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!latest) return;
    portalApi(`/reports/${latest.id}?session=${session}`)
      .then((d) => {
        setData(d);
        const clear = [...(d.months || [])].reverse().find((m) => m.clear);
        setPicked((clear || d.months?.[d.months.length - 1])?.month || null);
      })
      .catch((err) => setError(err.message));
    // Rain is a bonus: if it cannot be had right now the rest of the page still works
    portalApi(`/reports/${latest.id}/weather`)
      .then((w) => setWeather(Object.fromEntries((w.months || []).map((x) => [x.month, x]))))
      .catch(() => {});
  }, [latest?.id]);

  // Escape closes the Pro offer
  useEffect(() => {
    if (!offer) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOffer(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [offer]);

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

  function openLocked(ym) {
    track('month_view', { month: ym, locked: 1 }, latest?.id);
    setOffer(ym);
  }

  if (!latest) return <PortalHome />;

  const first = (me.user.name || '').split(' ')[0];
  const pro = me.access?.status === 'active';
  const months = data?.months || [];
  const open = new Map(months.map((m) => [m.month, m]));
  const slots = lastTwelve();
  // A month we have that falls outside the last twelve calendar months still gets its tile
  for (const m of months) if (!slots.includes(m.month)) slots.push(m.month);
  slots.sort();
  const images = data?.images;
  const date = new Date(latest.created_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' });

  // The month shown in the card
  const m = picked ? open.get(picked) : null;
  const w = picked ? weather[picked] : null;
  const prev = m ? [...months].filter((x) => x.month < m.month && x.clear).pop() : null;
  const v = vigourWord(m);
  const tips = m
    ? tipsFor({ month: m.month, rainMm: w?.rainMm ?? null, tempC: w?.tempC ?? null, ndvi: m.ndvi, prevNdvi: prev?.ndvi ?? null, thinPct: m.thinPct })
    : [];
  const partial = w && !w.complete && w.days > 0 && w.days < daysIn(w.month);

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
            {latest.healthy_pct}% healthy · {latest.stressed_pct}% distressed or worn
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
                ? 'Every month of satellite readings, rain and tips for your pitch.'
                : months.length === 1
                  ? 'Your free plan opens your latest clear month. Tap any other month to see it in Pro.'
                  : `Your free plan opens ${months.length || 'your latest'} months. Tap a locked month to see it in Pro.`}
            </p>
          </div>
          <Link to={`/portal/report/${latest.id}#month-by-month`} className="ffd-link">Month by month in the report</Link>
        </div>

        <div className="ffd-months" role="tablist" aria-label="Months">
          {data &&
            slots.map((ym) => {
              const x = open.get(ym);
              if (!x) {
                return (
                  <button key={ym} type="button" className="ffd-month locked" onClick={() => openLocked(ym)} title="Turf health for this month is in Pro">
                    <strong>{monthLabel(ym).split(' ')[0]}</strong>
                    <small>{ym.slice(0, 4)}</small>
                    <span className="ffd-lock" aria-hidden="true">🔒</span>
                    {weather[ym]?.rainMm != null && <small>{weather[ym].rainMm} mm</small>}
                  </button>
                );
              }
              const rain = weather[ym]?.rainMm;
              return (
                <button
                  key={ym}
                  type="button"
                  role="tab"
                  aria-selected={picked === ym}
                  className={`ffd-month ${picked === ym ? 'on' : ''}`}
                  onClick={() => setPicked(ym)}
                >
                  <strong>{monthLabel(ym).split(' ')[0]}</strong>
                  <small>{ym.slice(0, 4)}</small>
                  <span className={`ffd-dot ${vigourWord(x).tone}`} aria-hidden="true" />
                  <small>{rain !== null && rain !== undefined ? `${rain} mm` : x.clear ? `${healthScore(x) ?? '–'}/100` : 'Cloud'}</small>
                </button>
              );
            })}
          {!data && !error && <span className="ff-muted">Loading months...</span>}
        </div>

        {m && (
          <div className="ffd-monthcard">
            <div className="ffd-mc-head">
              <p className="ffm-eyebrow">{monthLabel(m.month, true)}</p>
              {!pro && <span className="ffd-free-tag">Your free month</span>}
            </div>
            <div className="ffm-reading ffd-reading">
              <div>
                <span className="ffm-label">Turf health</span>
                <strong className={`ffm-big ${v.tone}`}>
                  {healthScore(m) ?? 'Cloud'}
                  {healthScore(m) !== null && <small> /100</small>}
                </strong>
                <span className={`ffm-chip ${v.tone}`}>{v.word}</span>
              </div>
              <div>
                <span className="ffm-label">Rain</span>
                <strong className="ffm-big">
                  {w?.rainMm ?? '–'}
                  <small> mm</small>
                </strong>
                {w?.rainMm !== null && w?.rainMm !== undefined ? (
                  <span className="ffm-chip">{partial ? `First ${w.days} days` : rainWord(w.rainMm)}</span>
                ) : (
                  <span className="ffm-chip">Not in yet</span>
                )}
              </div>
              <div>
                <span className="ffm-label">Average temperature</span>
                <strong className="ffm-big">
                  {w?.tempC ?? '–'}
                  <small> °C</small>
                </strong>
                <span className="ffm-chip">{w?.tempC >= 8 ? 'Grass growing' : w?.tempC != null ? 'Slow growth' : 'Not in yet'}</span>
              </div>
            </div>
            {m.clear && m.strongPct !== null && (
              <>
                <div className="bar ffm-bar">
                  <span style={{ width: `${m.strongPct}%` }} />
                  <span style={{ width: `${m.moderatePct}%` }} />
                  <span style={{ width: `${m.thinPct}%` }} />
                </div>
                <p className="ffm-split">
                  {Math.round(m.strongPct)}% healthy · {Math.round(m.moderatePct)}% stressed · {Math.round(m.thinPct)}% distressed or worn
                </p>
              </>
            )}
            <h3>Tips for this month</h3>
            <ul className="ffm-tips">
              {tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="ffd-source">Turf health from Copernicus Sentinel 2. Rain and temperature are NASA POWER estimates for your area.</p>
          </div>
        )}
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

      {offer && (
        <div className="ffd-offer-back" onClick={() => setOffer(null)}>
          <div className="ffd-offer" role="dialog" aria-modal="true" aria-labelledby="ffd-offer-title" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="ffd-offer-x" onClick={() => setOffer(null)} aria-label="Close">
              ×
            </button>
            <span className="ff-pro-tag">Pro</span>
            <h2 id="ffd-offer-title">{monthLabel(offer, true)} is in Pro</h2>
            <p>
              {weather[offer]?.rainMm != null ? `${weather[offer].rainMm} mm of rain fell near you in ${monthLabel(offer, true)}. ` : ''}
              See how your pitch looked from space that month and what to do about it. Pro opens all 12 months for
              €{PRO.price} a month.
            </p>
            <ul className="ffm-tips ffd-offer-list">
              <li>Satellite turf health map for every month</li>
              <li>Rain, temperature and care tips month by month</li>
              <li>Stress alerts, more pitches and PDF reports</li>
            </ul>
            <div className="ffd-offer-cta">
              <UpgradeCta where="locked_month" label={`Upgrade to Pro, €${PRO.price} a month`} />
              <button type="button" className="ffd-offer-later" onClick={() => setOffer(null)}>
                Not now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
