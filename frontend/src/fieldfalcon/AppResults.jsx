// oramara/frontend/src/fieldfalcon/AppResults.jsx
// The free map's results inside the app, so a club sees its turf on the same map it drew on.
// On the map: the photo spot check over the pitch, each goalmouth with its score and the weak spots lettered A to D.
// In the side panel: this week's jobs first, each tied to a named part of the pitch, then the score, what the colours mean,
// the weak spots, this month's tips and the year as tiles, with the month Free opens and the rest locked,
// each showing the rain that fell near them. Under the year: why the month looks as it does, against the pitch's own
// normal, the rain and ground wetness against the usual, the air near the pitch and how sure the reading is.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import L from '../lib/leaflet.js';
import { Meter } from './FFMapHero.jsx';
import { monthLabel } from '../components/NdviChart.jsx';
import { portalApi, session, track } from '../pages/portal/portalApi.js';
import { FF_PLANS } from '../config/fieldfalcon.js';
import { healthScore, rainWord, tipsFor, vigourWord } from '../config/turfTips.js';
import { jobsFor } from '../config/pitchJobs.js';
import { whyFor } from '../config/pitchCauses.js';
import Loader from '../components/Loader.jsx';

const PRO = FF_PLANS.find((p) => p.id === 'pro');
const tone = (s) => (s >= 80 ? 'green' : s >= 65 ? 'gold' : 'red');
const word = (s) => (s >= 80 ? 'Strong' : s >= 65 ? 'Fair' : 'Needs work');
const longDay = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// The twelve months up to and including this one, oldest first
function lastTwelve() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

// A point on the measured photo (pixels) to a place on the map, from the photo's corners
function pixelToLatLng(bounds, size, x, y) {
  const [[south, west], [north, east]] = bounds;
  return [north - (y / size.h) * (north - south), west + (x / size.w) * (east - west)];
}

// analysisId: the free map. mapRef: the app's Leaflet map. mapBox: the element over the map for the meter and key.
// showLayer: the analysis layer is on. pro: every month opens.
export default function AppResults({ analysisId, mapRef, mapBox, showLayer, pro = false, upgradeRequested = false }) {
  const [data, setData] = useState(null);
  const [weather, setWeather] = useState({});
  const [context, setContext] = useState({ air: {}, normal: {}, normalStatus: null });
  const [picked, setPicked] = useState(null); // null: the photo spot check, or an open month
  const [monthLayer, setMonthLayer] = useState(null);
  const [size, setSize] = useState(null); // the measured photo's size in pixels, for placing the weak spot letters
  const [offer, setOffer] = useState(null); // a locked month someone tapped
  const [requested, setRequested] = useState(upgradeRequested);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const layer = useRef(null);

  useEffect(() => {
    setData(null);
    portalApi(`/reports/${analysisId}?session=${session}`)
      .then(setData)
      .catch((err) => setError(err.message));
    // Rain, air and the pitch's normal are a bonus: if they cannot be had right now the rest still works
    let gone = false;
    let again = null;
    const load = (tries) =>
      portalApi(`/reports/${analysisId}/weather`)
        .then((w) => {
          if (gone) return;
          setWeather(Object.fromEntries((w.months || []).map((x) => [x.month, x])));
          setContext({
            air: Object.fromEntries((w.air || []).map((x) => [x.month, x])),
            normal: Object.fromEntries((w.normal?.months || []).map((x) => [x.month, x])),
            normalStatus: w.normal?.status || null
          });
          // The first time, the pitch's past years are read in the background: look again shortly
          if (w.normal?.status === 'working' && tries > 0) again = setTimeout(() => load(tries - 1), 45000);
        })
        .catch(() => {});
    load(4);
    return () => {
      gone = true;
      clearTimeout(again);
    };
  }, [analysisId]);

  // How big the measured photo is, so the letters land in the right place
  useEffect(() => {
    const src = data?.images?.overlay || data?.images?.heatmap;
    if (!src) return;
    const img = new Image();
    img.onload = () => setSize({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = src;
  }, [data]);

  // A month's satellite map, for the months this plan opens
  useEffect(() => {
    setMonthLayer(null);
    if (!picked) return;
    let gone = false;
    portalApi(`/reports/${analysisId}/months/${picked}`)
      .then((r) => !gone && setMonthLayer(r))
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [picked, analysisId]);

  // Everything drawn on the map, redrawn when the view changes
  useEffect(() => {
    const mp = mapRef.current;
    if (!mp || !data) return undefined;
    layer.current?.remove();
    const g = L.layerGroup().addTo(mp);
    layer.current = g;
    const bounds = data.analysis.imagery?.bounds;
    if (showLayer && bounds) {
      if (picked) {
        if (monthLayer?.image) L.imageOverlay(monthLayer.image, monthLayer.bounds, { opacity: 0.85, interactive: false }).addTo(g);
      } else {
        const img = data.images.overlay || data.images.heatmap;
        L.imageOverlay(img, bounds, { opacity: data.images.overlay ? 0.85 : 0.7, interactive: false }).addTo(g);
        // Each goalmouth, measured from its own closer photo
        for (const p of data.parts.filter((x) => x.kind === 'goalmouth')) {
          if (p.images.overlay && p.bounds) L.imageOverlay(p.images.overlay, p.bounds, { opacity: 0.9, interactive: false }).addTo(g);
          if (p.geo_polygon?.length) {
            L.polygon(p.geo_polygon, { color: '#ffffff', weight: 1.5, dashArray: '4 4', fill: false, interactive: true })
              .bindTooltip(`${p.label.replace(' end', '')} goalmouth ${p.score}`, { permanent: true, direction: 'center', className: 'ffw-tip' })
              .addTo(g);
          }
        }
        // The weak spots, lettered as in the panel
        if (size) {
          for (const z of data.analysis.zones || []) {
            const icon = L.divIcon({ className: 'ffw-zone', html: `<span>${z.letter}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
            L.marker(pixelToLatLng(bounds, size, z.x, z.y), { icon, keyboard: false, interactive: false }).addTo(g);
          }
        }
      }
    }
    return () => {
      g.remove();
      if (layer.current === g) layer.current = null;
    };
  }, [data, showLayer, picked, monthLayer, size]);

  async function upgrade(where) {
    setBusy(true);
    track('upgrade_click', { where }, analysisId);
    try {
      await portalApi('/upgrade', { method: 'POST', body: { plan: 'pro' } });
      setRequested(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  function zoomToGoal(gm) {
    if (!gm?.geo_polygon?.length) return;
    setPicked(null);
    mapRef.current?.fitBounds(L.latLngBounds(gm.geo_polygon), { maxZoom: 20, padding: [40, 40] });
  }

  function zoomToZone(z) {
    const bounds = data?.analysis.imagery?.bounds;
    if (!size || !bounds) return;
    setPicked(null);
    mapRef.current?.setView(pixelToLatLng(bounds, size, z.x, z.y), 20);
  }

  if (error) return <p className="ff-auth-error">{error}</p>;
  if (!data) {
    return (
      <div className="ffw-state">
        <Loader label="Loading your results" />
      </div>
    );
  }

  const a = data.analysis;
  const ai = a.ai_report && !a.ai_report.error ? a.ai_report : null;
  const goals = data.parts.filter((x) => x.kind === 'goalmouth');
  const months = data.months || [];
  const open = new Map(months.map((m) => [m.month, m]));
  const slots = lastTwelve();
  for (const m of months) if (!slots.includes(m.month)) slots.push(m.month);
  slots.sort();
  const latestClear = [...months].reverse().find((m) => m.clear) || months[months.length - 1] || null;
  const shown = picked ? open.get(picked) : latestClear;
  const w = shown ? weather[shown.month] : null;
  const prev = shown ? months.filter((x) => x.month < shown.month && x.clear).pop() : null;
  const tips = shown
    ? tipsFor({ month: shown.month, rainMm: w?.rainMm ?? null, tempC: w?.tempC ?? null, ndvi: shown.ndvi, prevNdvi: prev?.ndvi ?? null, thinPct: shown.thinPct, brownPct: a.imagery?.brownPct ?? null })
    : [];
  const why = shown
    ? whyFor({
        month: shown.month,
        satMonth: shown,
        normal: context.normal[shown.month],
        normalStatus: context.normalStatus,
        weather: w,
        air: context.air[shown.month]
      })
    : null;
  const v = picked && shown ? vigourWord(shown) : null;
  const monthScore = picked && shown ? healthScore(shown) : null;
  const moderate = Math.max(0, Math.round((100 - a.healthy_pct - a.stressed_pct) * 10) / 10);
  const aiZone = (letter) => (ai?.zones || []).find((z) => z.letter === letter);
  const lw = latestClear ? weather[latestClear.month] : null;
  const jobs = jobsFor({
    pitchScore: a.score,
    goals: goals.map((g) => ({ label: g.label, score: g.score, id: g.id })),
    zones: a.zones || [],
    aiZones: ai?.zones || [],
    month: latestClear?.month || a.imagery?.photoDate?.slice(0, 7) || null,
    rainMm: lw?.rainMm ?? null,
    tempC: lw?.tempC ?? null
  });
  function showJob(job) {
    if (job.zone) zoomToZone(job.zone);
    else if (job.goalId) zoomToGoal(goals.find((g) => g.id === job.goalId));
  }

  const Cta = ({ where, label }) =>
    requested ? (
      <span className="ffd-requested">✓ Asked for Pro. We will be in touch within one working day.</span>
    ) : (
      <button type="button" className="ff-btn ff-btn-turf" onClick={() => upgrade(where)} disabled={busy}>
        {busy ? 'Sending...' : label}
      </button>
    );

  const overMap =
    mapBox &&
    showLayer &&
    createPortal(
      <>
        {picked ? (
          monthScore !== null && <Meter score={monthScore} word={v.word} tone={v.tone} />
        ) : (
          <Meter score={a.score} word={word(a.score)} tone={tone(a.score)} />
        )}
        {!picked && (
          <div className="ffm-legend ffw-legend" aria-label="Map key">
            <span>
              <i className="k-green" />
              Healthy
            </span>
            <span>
              <i className="k-gold" />
              Stressed
            </span>
            <span>
              <i className="k-red" />
              Distressed
            </span>
            <span>
              <i className="k-dirt" />
              Worn
            </span>
          </div>
        )}
      </>,
      mapBox
    );

  return (
    <div className="ffw-results-panel">
      {overMap}
      <p className="ffw-eyebrow">{a.label || 'Main pitch'}</p>
      <section className="ffw-jobs">
        <h2>Jobs for this week</h2>
        <ol>
          {jobs.map((job) => {
            const tappable = Boolean(job.zone || job.goalId);
            const Where = tappable ? 'button' : 'span';
            return (
              <li key={job.where}>
                <Where {...(tappable ? { type: 'button', onClick: () => showJob(job), title: 'Show on the map' } : {})} className="ffw-job-where">
                  {job.zone && <span className="ffw-zone-letter">{job.zone.letter}</span>}
                  {job.where}
                </Where>
                <p>{job.what}</p>
                <small>{job.why}</small>
              </li>
            );
          })}
        </ol>
      </section>
      <h2 className="ffw-score-title">How the pitch looks</h2>
      <div className="ffw-score">
        <strong className={tone(a.score)}>
          {a.score}
          <small>/100</small>
        </strong>
        <div>
          <span className={`ffm-chip ${tone(a.score)}`}>{word(a.score)}</span>
          <p className="ffw-small">{a.imagery?.photoDate ? `Aerial photo of ${longDay(a.imagery.photoDate)}` : 'From the latest aerial photo'}</p>
        </div>
      </div>
      {ai?.headline && <p className="ffw-note">{ai.headline}</p>}
      <div className="bar ffm-bar">
        <span style={{ width: `${a.healthy_pct}%` }} />
        <span style={{ width: `${moderate}%` }} />
        <span style={{ width: `${a.stressed_pct}%` }} />
      </div>
      <p className="ffw-small">
        {a.healthy_pct}% healthy · {moderate}% stressed · {a.stressed_pct}% distressed or worn
      </p>
      <dl className="ffm-key">
        <div>
          <dt>Stressed</dt>
          <dd>Paler or yellowing grass</dd>
        </div>
        <div>
          <dt>Distressed</dt>
          <dd>Clearly yellow or thin</dd>
        </div>
        <div>
          <dt>Worn</dt>
          <dd>Brown, dead or bare looking</dd>
        </div>
      </dl>

      {goals.length > 0 && (
        <section className="ffw-block">
          <h2>Goalmouths</h2>
          <div className="ffw-goals">
            {goals.map((gm) => (
              <div key={gm.id}>
                <span>{gm.label}</span>
                <strong className={tone(gm.score)}>{gm.score}</strong>
                <small>{gm.stressed_pct}% distressed or worn</small>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="ffw-block">
        <h2>Weak spots</h2>
        {(a.zones || []).length ? (
          <ul className="ffw-zones">
            {a.zones.map((z) => {
              const x = aiZone(z.letter);
              return (
                <li key={z.letter}>
                  <button type="button" onClick={() => zoomToZone(z)} title="Show on the map">
                    <span className="ffw-zone-letter">{z.letter}</span>
                    <span>
                      <strong>{z.label}</strong>
                      <small>
                        {z.stressedPct}% distressed or worn{z.edge ? ', mostly along the edge' : ''}
                      </small>
                    </span>
                  </button>
                  {x?.what_we_see && <p>{x.what_we_see}</p>}
                  {x?.actions?.[0] && <p className="ffw-zone-do">{x.actions[0]}</p>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="ffw-small">No part of the pitch stands out as weaker than the rest. Keep up what you are doing.</p>
        )}
      </section>

      <section className="ffw-block">
        <h2>Your year from space</h2>
        <p className="ffw-small">
          {pro ? 'Tap any month to see it on the map.' : 'Free opens your latest clear month. The rest of the year is in Pro, with the rain that fell near you.'}
        </p>
        <div className="ffw-months" role="tablist" aria-label="Months">
          <button type="button" role="tab" aria-selected={!picked} className={`ffw-month photo ${!picked ? 'on' : ''}`} onClick={() => {
            setOffer(null);
            setPicked(null);
          }}>
            <strong>Photo</strong>
            <small>Spot check</small>
          </button>
          {slots.map((ym) => {
            const x = open.get(ym);
            const rain = weather[ym]?.rainMm;
            if (!x) {
              return (
                <button
                  key={ym}
                  type="button"
                  className={`ffw-month locked ${offer === ym ? 'on' : ''}`}
                  onClick={() => {
                    track('month_view', { month: ym, locked: 1 }, analysisId);
                    setOffer(offer === ym ? null : ym);
                  }}
                  title="This month is in Pro"
                >
                  <strong>{monthLabel(ym).split(' ')[0]}</strong>
                  <small>{rain != null ? `${rain} mm` : ym.slice(0, 4)}</small>
                  <span aria-hidden="true">🔒</span>
                </button>
              );
            }
            return (
              <button key={ym} type="button" role="tab" aria-selected={picked === ym} className={`ffw-month ${picked === ym ? 'on' : ''}`} onClick={() => {
                  setOffer(null);
                  setPicked(ym);
                }}>
                <strong>{monthLabel(ym).split(' ')[0]}</strong>
                <small>{rain != null ? `${rain} mm` : x.clear ? `${healthScore(x) ?? '–'}/100` : 'Cloud'}</small>
                <span className={`ffd-dot ${vigourWord(x).tone}`} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        {offer && (
          <div className="ffw-offer">
            <strong>{monthLabel(offer, true)} is in Pro</strong>
            <p>
              {weather[offer]?.rainMm != null ? `${weather[offer].rainMm} mm of rain fell near you that month (${rainWord(weather[offer].rainMm).toLowerCase()}). ` : ''}
              Pro shows how your pitch looked from space every month, for €{PRO.price} a month.
            </p>
            <Cta where="app_locked_month" label="Ask for Pro" />
          </div>
        )}
      </section>

      {why?.lines.length > 0 && (
        <section className="ffw-block ffw-why">
          <h2>Why {monthLabel(shown.month, true)} looks like this</h2>
          <ul>
            {why.lines.map((l) => (
              <li key={l.text} className={l.tone}>
                {l.text}
              </li>
            ))}
          </ul>
          {why.causes && (
            <div className="ffw-cause">
              <strong>Likely cause</strong>
              {why.causes.map((c) => (
                <p key={c}>{c}</p>
              ))}
            </div>
          )}
        </section>
      )}

      {shown && (
        <section className="ffw-block">
          <h2>{picked ? monthLabel(shown.month, true) : `Tips for ${monthLabel(shown.month, true)}`}</h2>
          {picked && (
            <p className="ffw-small">
              Turf health from space {monthScore ?? 'hidden by cloud'}
              {monthScore !== null ? '/100' : ''}
              {w?.rainMm != null ? ` · ${w.rainMm} mm of rain` : ''}
              {w?.tempC != null ? ` · ${w.tempC}°C on average` : ''}
            </p>
          )}
          <ul className="ffm-tips ffw-tips">
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}

      <Link to={`/portal/report/${analysisId}`} className="ff-btn ff-btn-turf ffw-go">
        Open the full report and care plan
      </Link>
      <p className="ffw-source">
        Photo © Esri. Turf health from Copernicus Sentinel 2, compared with up to six years of the same pitch. Rain, temperature and soil wetness are
        NASA POWER estimates for your area, with the usual since 2001. Air from the Copernicus CAMS European air quality model.
      </p>
    </div>
  );
}
