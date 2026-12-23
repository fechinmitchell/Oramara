// oramara/frontend/src/components/MonthExplorer.jsx
// The pitch month by month: pick 1, 3, 6 or 12 months, then step through each month with its
// Sentinel 2 vigour map laid over the aerial photo, squared up, with the numbers and notes for that month.
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { monthLabel } from './NdviChart.jsx';
import { UpsellContext, UpgradeButton } from './CareProgramme.jsx';
import { SquaredImage } from './SquaredImage.jsx';
import { healthScore, meterPosition, vigourWord } from '../config/turfTips.js';
import { WhyBox } from './PitchWhy.jsx';
import AreaMap from './AreaMap.jsx';
import LayerChart from './LayerChart.jsx';
import Loader from './Loader.jsx';

const RANGES = [1, 3, 6, 12];

const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

// Lay the month map over the photo, using the corners of each image. fill washes the pitch in one colour instead,
// for the rain, ground and air layers.
function compose(photoSrc, photoBounds, monthSrc, monthBounds, outline, fill) {
  return new Promise((resolve, reject) => {
    const photo = new Image();
    const month = new Image();
    let loaded = 0;
    const done = () => {
      if (++loaded < 2) return;
      const W = photo.naturalWidth;
      const H = photo.naturalHeight;
      const [[ps, pw], [pn, pe]] = photoBounds;
      const X = (lon) => ((lon - pw) / (pe - pw)) * W;
      const Y = (lat) => ((mercY(pn) - mercY(lat)) / (mercY(pn) - mercY(ps))) * H;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(photo, 0, 0);
      // Soften the photo a little so the colours read clearly
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, 0, W, H);
      if (monthSrc) {
        const [[ms, mw], [mn, me]] = monthBounds;
        ctx.globalAlpha = 0.88;
        ctx.drawImage(month, X(mw), Y(mn), X(me) - X(mw), Y(ms) - Y(mn));
        ctx.globalAlpha = 1;
      }
      if (fill && outline?.length > 2) {
        ctx.globalAlpha = 0.62;
        ctx.fillStyle = fill;
        ctx.beginPath();
        outline.forEach(([lat, lon], i) => (i ? ctx.lineTo(X(lon), Y(lat)) : ctx.moveTo(X(lon), Y(lat))));
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (outline?.length > 2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = Math.max(2, W / 400);
        ctx.beginPath();
        outline.forEach(([lat, lon], i) => (i ? ctx.lineTo(X(lon), Y(lat)) : ctx.moveTo(X(lon), Y(lat))));
        ctx.closePath();
        ctx.stroke();
      }
      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    photo.onload = done;
    month.onload = done;
    photo.onerror = reject;
    month.onerror = () => done();
    photo.src = photoSrc;
    if (monthSrc) month.src = monthSrc;
    else done();
  });
}

// The months before a given 'YYYY-MM', oldest first
function monthsBefore(first, count) {
  if (!first || count <= 0) return [];
  const [y, m] = first.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}

const ZOOMS = [1, 1.5, 2, 3];

// What the map can show: the satellite turf health, or the rain, ground and air near the pitch that month
const LAYERS = [
  { key: 'turf', label: 'Turf health' },
  { key: 'rain', label: 'Rain' },
  { key: 'soil', label: 'Ground' },
  { key: 'air', label: 'Air' }
];

// why: optional, gives the lines and likely cause for a month (rain, ground, air and the pitch's own normal)
// layers: optional, gives the rain, ground and air colours for a month so the map can show them
// loadArea: optional, loads rain, ground and air over the wider area for a month, shown on an area map
// series: optional, gives the pitch's rain, ground or air through the months for the chart under the area map
export default function MonthExplorer({ months = [], notes, photo, photoBounds, outline, loadMonth, onView, hint, why, layers, loadArea, series }) {
  const upsell = useContext(UpsellContext);
  const available = months.length;
  const freeRange = upsell?.months || 12;
  const [range, setRange] = useState(() => RANGES.filter((r) => r <= Math.max(1, available)).pop() || 1);
  const shown = months.slice(-range);
  const [pick, setPick] = useState(() => {
    const clear = months.filter((m) => m.clear);
    return (clear[clear.length - 1] || months[months.length - 1])?.month || null;
  });
  const [views, setViews] = useState({}); // month -> composed image, or 'none' when there is no map
  const [busy, setBusy] = useState(false);
  const [showLayer, setShowLayer] = useState(true);
  const [plain, setPlain] = useState(null); // the photo with the outline only, for analysis off
  const [zoom, setZoom] = useState(0); // index into ZOOMS
  const [layer, setLayer] = useState('turf');
  const [tints, setTints] = useState({}); // 'colour' -> the photo with the pitch washed in that colour
  const [areas, setAreas] = useState({}); // month -> the area around the pitch, 'loading' or 'failed'
  const seen = useRef(new Set());
  const lockedRange = range > freeRange;

  // Keep the picked month inside the range on show
  useEffect(() => {
    if (!shown.some((m) => m.month === pick) && shown.length) {
      const clear = shown.filter((m) => m.clear);
      setPick((clear[clear.length - 1] || shown[shown.length - 1]).month);
    }
  }, [range]);

  useEffect(() => {
    if (!pick || !photo || !photoBounds || views[pick]) return;
    const m = months.find((x) => x.month === pick);
    let cancelled = false;
    setBusy(true);
    (async () => {
      let data = null;
      if (m?.clear && loadMonth) {
        try {
          data = await loadMonth(pick);
        } catch {
          data = null;
        }
      }
      try {
        const url = await compose(photo, photoBounds, data?.image, data?.bounds, outline);
        if (!cancelled) setViews((v) => ({ ...v, [pick]: { url, map: Boolean(data) } }));
      } catch {
        if (!cancelled) setViews((v) => ({ ...v, [pick]: { url: photo, map: false } }));
      }
      if (!cancelled) setBusy(false);
    })();
    if (!seen.current.has(pick)) {
      seen.current.add(pick);
      onView?.(pick);
    }
    return () => {
      cancelled = true;
    };
  }, [pick]);

  // The photo without the analysis, made once when first asked for
  useEffect(() => {
    if (showLayer || plain || !photo || !photoBounds) return;
    compose(photo, photoBounds, null, null, outline)
      .then(setPlain)
      .catch(() => setPlain(photo));
  }, [showLayer]);

  // The rain, ground or air layer for the picked month
  const monthLayers = layers && pick ? layers(pick) : {};
  const active = layer !== 'turf' ? monthLayers[layer] || null : null;
  useEffect(() => {
    if (!active || tints[active.color] || !photo || !photoBounds) return;
    compose(photo, photoBounds, null, null, outline, active.color)
      .then((url) => setTints((t) => ({ ...t, [active.color]: url })))
      .catch(() => {});
  }, [active?.color]);

  // The wider area for the picked month, when the map shows rain, ground or air
  const areaMode = Boolean(layer !== 'turf' && loadArea);
  useEffect(() => {
    if (!areaMode || !pick || areas[pick]) return;
    setAreas((a) => ({ ...a, [pick]: 'loading' }));
    loadArea(pick)
      .then((d) => setAreas((a) => ({ ...a, [pick]: d })))
      .catch(() => setAreas((a) => ({ ...a, [pick]: 'failed' })));
  }, [areaMode, pick]);
  const area = areaMode ? areas[pick] : null;
  const areaGrid = area && typeof area === 'object' ? area[layer] : null;

  const idx = shown.findIndex((m) => m.month === pick);
  const m = shown[idx];
  const go = (d) => {
    const next = shown[idx + d];
    if (next) setPick(next.month);
  };
  const prevClear = useMemo(() => {
    const all = months.slice(0, months.findIndex((x) => x.month === pick));
    return [...all].reverse().find((x) => x.clear) || null;
  }, [pick, months]);
  const prevScore = healthScore(prevClear);
  const change = m?.clear && prevScore !== null && healthScore(m) !== null ? healthScore(m) - prevScore : null;
  const v = m?.clear ? vigourWord(m) : { word: 'No clear view', tone: 'grey' };
  const score = m?.clear ? healthScore(m) : null;
  const view = pick ? views[pick] : null;

  if (!available) return null;

  return (
    <div
      className="mx"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
      }}
    >
      <div className="mx-ranges" role="tablist" aria-label="How far back">
        {RANGES.map((r) => {
          const locked = upsell && r > freeRange;
          const missing = !upsell && r > available && r !== RANGES.find((x) => x >= available);
          if (missing) return null;
          return (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={range === r}
              className={`mx-range ${range === r ? 'on' : ''} ${locked ? 'locked' : ''}`}
              onClick={() => setRange(r)}
            >
              {locked && <span aria-hidden="true">🔒 </span>}
              {r === 1 ? '1 month' : r === 12 ? '12 months' : `${r} months`}
            </button>
          );
        })}
      </div>

      {lockedRange ? (
        <div className="mx-locked">
          <span className="cp-lock" aria-hidden="true">🔒</span>
          <div>
            <strong>See all {range} months of your pitch</strong>
            <p className="small muted">
              Your free view covers {freeRange === 1 ? 'the last month' : `the last ${freeRange} months`}. The full year shows every month,
              with the turf health map and notes for each,{' '}
              {upsell.pro ? `with ${upsell.pro.name} for €${upsell.pro.price} a month.` : `for €${upsell.price} a year (about €${upsell.perMonth} a month).`}
            </p>
          </div>
          <UpgradeButton label="Unlock 12 months" small />
        </div>
      ) : (
        <>
          <div className="mx-strip" role="tablist" aria-label="Months">
            {/* On a free window, the months before it show as locked tiles so the club can see what the full year adds */}
            {upsell && shown.length === available && available < 12 &&
              monthsBefore(shown[0]?.month, 12 - shown.length).map((ym) => (
                <button key={ym} type="button" className="mx-month mx-ghost" onClick={() => setRange(12)} title="In the full year">
                  <strong>{monthLabel(ym).split(' ')[0]}</strong>
                  <small>{ym.slice(0, 4)}</small>
                  <span aria-hidden="true">🔒</span>
                  <small>0.00</small>
                </button>
              ))}
            {shown.map((x) => {
              const t = x.clear ? vigourWord(x).tone : 'grey';
              return (
                <button
                  key={x.month}
                  type="button"
                  role="tab"
                  aria-selected={x.month === pick}
                  className={`mx-month ${x.month === pick ? 'on' : ''} ${x.clear ? '' : 'cloudy'}`}
                  onClick={() => setPick(x.month)}
                >
                  <strong>{monthLabel(x.month).split(' ')[0]}</strong>
                  <small>{x.month.slice(0, 4)}</small>
                  <span className={`mx-dot ${t}`} aria-hidden="true" />
                  <small>{x.clear ? healthScore(x) ?? x.ndvi.toFixed(2) : 'Cloud'}</small>
                </button>
              );
            })}
          </div>

          {m && layers && (
              <div className="mx-layers" role="tablist" aria-label="What the map shows">
                {LAYERS.map((l) => {
                  const off = l.key !== 'turf' && !monthLayers[l.key];
                  return (
                    <button
                      key={l.key}
                      type="button"
                      role="tab"
                      aria-selected={layer === l.key}
                      className={`mx-layer ${layer === l.key ? 'on' : ''}`}
                      disabled={off}
                      title={off ? 'No reading for this month' : undefined}
                      onClick={() => setLayer(l.key)}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
            )}
          {m && areaMode && (
            <div className="mx-area">
              <div className="mx-area-map">
                <button type="button" className="mx-nav prev" onClick={() => go(-1)} disabled={idx <= 0} aria-label="Month before">‹</button>
                {area === 'loading' || !area ? (
                  <div className="mx-area-wait"><Loader label="Loading the area around the pitch" /></div>
                ) : !areaGrid ? (
                  <div className="mx-area-wait"><p className="muted small">No {LAYERS.find((l) => l.key === layer).label.toLowerCase()} readings for the area this month.</p></div>
                ) : (
                  <AreaMap area={area} layer={layer} outline={outline} reading={active} />
                )}
                {areaGrid && active && (
                  <div className="mx-key">
                    <strong>{LAYERS.find((l) => l.key === layer).label}</strong>
                    <ul>
                      {active.steps.map((x) => (
                        <li key={x.word} className={x.on ? 'on' : ''}>
                          <i style={{ background: x.color }} />
                          {x.word}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <button type="button" className="mx-nav next" onClick={() => go(1)} disabled={idx >= shown.length - 1} aria-label="Month after">›</button>
              </div>
              <div className="mx-area-side">
                <span className="mx-eyebrow">Month {idx + 1} of {shown.length}</span>
                <h4>{monthLabel(m.month, true)}</h4>
                {active ? (
                  <div className="mx-area-reading">
                    <span className="mx-area-swatch" style={{ background: active.color }} />
                    <div>
                      <strong>{active.value}</strong>
                      <span className="small">at the pitch · {active.steps.find((x) => x.on)?.word}</span>
                    </div>
                  </div>
                ) : (
                  <p className="small muted">No reading at the pitch this month.</p>
                )}
                {active && <p className="small">{active.text}</p>}
                <p className="small muted">
                  The map is zoomed to the club grounds.{' '}
                  {layer === 'air'
                    ? 'The air reading is for a square of about 11 by 7 km from the Copernicus CAMS European air model, so the whole ground shares one colour.'
                    : 'The reading is for a square of about 55 by 42 km from NASA POWER, so the whole ground shares one colour.'}{' '}
                  Press Wider area to see the squares around it.
                </p>
                {why && <WhyBox month={m.month} why={why(m)} />}
              </div>
            </div>
          )}
          {m && areaMode && series && (
            <LayerChart kind={layer} series={series(layer, shown.map((x) => x.month))} selected={pick} onPick={setPick} />
          )}

          {m && !areaMode && (
            <div className="mx-view">
              <div className="mx-image">
                <button type="button" className="mx-nav prev" onClick={() => go(-1)} disabled={idx <= 0} aria-label="Month before">‹</button>
                {view ? (
                  <div className={`mx-zoomwrap ${zoom ? 'zoomed' : ''}`}>
                    <div className="mx-zoominner" style={{ width: `${ZOOMS[zoom] * 100}%` }}>
                      <SquaredImage
                        src={active ? tints[active.color] || plain || view.url : showLayer ? view.url : plain || view.url}
                        outline={outline}
                        alt={
                          active
                            ? `${LAYERS.find((l) => l.key === layer).label} near the pitch in ${monthLabel(m.month, true)}: ${active.value}`
                            : `The pitch in ${monthLabel(m.month, true)}${showLayer ? '' : ', analysis off'}`
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mx-loading">{busy && <Loader label="Loading the map" />}</div>
                )}
                {view && (
                  <div className="mx-tools">
                    <div className="mx-zoom">
                      <button type="button" onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoom >= ZOOMS.length - 1} aria-label="Zoom in">+</button>
                      <button type="button" onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0} aria-label="Zoom out">−</button>
                    </div>
                    {!active && (
                      <button
                        type="button"
                        className={`mx-switch ${showLayer ? 'on' : ''}`}
                        onClick={() => setShowLayer((x) => !x)}
                        aria-pressed={showLayer}
                        disabled={!view.map}
                      >
                        <i aria-hidden="true" />
                        Analysis {showLayer ? 'on' : 'off'}
                      </button>
                    )}
                  </div>
                )}
                {view && active && (
                  <div className="mx-key" aria-label={`${LAYERS.find((l) => l.key === layer).label}: ${active.value}`}>
                    <strong>{active.value}</strong>
                    <ul>
                      {active.steps.map((x) => (
                        <li key={x.word} className={x.on ? 'on' : ''}>
                          <i style={{ background: x.color }} />
                          {x.word}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {view && !active && score !== null && (
                  <div className="mx-meter" aria-label={`Turf health ${score} out of 100, ${v.word}`}>
                    <span>Good</span>
                    <div className="mx-meter-bar">
                      <i style={{ bottom: `${meterPosition(score)}%` }} />
                    </div>
                    <span>Poor</span>
                    <strong className={v.tone}>{score}</strong>
                  </div>
                )}
                <button type="button" className="mx-nav next" onClick={() => go(1)} disabled={idx >= shown.length - 1} aria-label="Month after">›</button>
              </div>
              <div className="mx-info">
                <span className="mx-eyebrow">Month {idx + 1} of {shown.length}</span>
                <h4>{monthLabel(m.month, true)}</h4>
                <div className="mx-verdict">
                  <span className={`tr-chip ${v.tone}`}>{v.word}</span>
                  {score !== null && <span className="mx-ndvi">Turf health {score}/100</span>}
                  {change !== null && Math.abs(change) >= 1 && (
                    <span className={`mx-change ${change > 0 ? 'up' : 'down'}`}>
                      {change > 0 ? '▲' : '▼'} {Math.abs(change)} on {monthLabel(prevClear.month).split(' ')[0]}
                    </span>
                  )}
                </div>
                {m.clear && m.strongPct !== null ? (
                  <>
                    <div className="mx-bar" aria-hidden="true">
                      <i className="green" style={{ width: `${m.strongPct}%` }} />
                      <i className="gold" style={{ width: `${m.moderatePct}%` }} />
                      <i className="red" style={{ width: `${m.thinPct}%` }} />
                    </div>
                    <p className="small mx-split">
                      <span><b className="green" />{m.strongPct}% healthy</span>
                      <span><b className="gold" />{m.moderatePct}% stressed</span>
                      <span><b className="red" />{m.thinPct}% distressed or worn</span>
                    </p>
                  </>
                ) : (
                  <p className="small muted">Too much cloud this month for a clear view from the satellite.</p>
                )}
                <p className="small">{notes?.get(m.month) || hint?.(m.month)}</p>
                {why && <WhyBox month={m.month} why={why(m)} />}
                {view && !view.map && m.clear && <p className="small muted">The coloured map is not available for this month; the numbers are.</p>}
                {active && (
                  <p className="small mx-layer-note">
                    <b style={{ background: active.color }} />
                    {active.text} This is one reading for the area around the pitch, so the whole pitch shows one colour.
                  </p>
                )}
                <p className="mx-legend small muted">
                  {active ? (
                    'Rain and ground from NASA POWER, air from Copernicus CAMS · use ‹ › or the arrow keys'
                  ) : (
                    <>
                      <span className="mx-scale" aria-hidden="true" /> distressed to healthy · Sentinel 2, 10 m squares · use ‹ › or the arrow keys
                    </>
                  )}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}