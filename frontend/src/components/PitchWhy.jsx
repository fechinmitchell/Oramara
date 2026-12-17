// oramara/frontend/src/components/PitchWhy.jsx
// Why each month looks as it does: the pitch against its own normal, the rain and ground wetness against the usual
// for the area, the air near the pitch and how sure the satellite reading is. Loads once per report; the first time,
// the pitch's past years are read in the background, so it looks again a few times until they are ready.
import { useEffect, useState } from 'react';
import { monthLabel } from './NdviChart.jsx';
import { layerSeries, mapLayers, monthCells, whyFor } from '../config/pitchCauses.js';
import Loader from './Loader.jsx';

const byMonth = (list) => Object.fromEntries((list || []).map((x) => [x.month, x]));

// { status: 'loading' | 'ready' | 'off', weather, air, normal, normalStatus }
export function usePitchContext(loadContext, key) {
  const [ctx, setCtx] = useState({ status: loadContext ? 'loading' : 'off', weather: {}, air: {}, normal: {}, normalStatus: null });

  useEffect(() => {
    if (!loadContext) return undefined;
    let gone = false;
    let again = null;
    setCtx((c) => ({ ...c, status: 'loading' }));
    const load = (tries) =>
      loadContext()
        .then((d) => {
          if (gone) return;
          setCtx({
            status: d.months?.length ? 'ready' : 'off',
            weather: byMonth(d.months),
            air: byMonth(d.air),
            normal: byMonth(d.normal?.months),
            normalStatus: d.normal?.status || null
          });
          if (d.normal?.status === 'working' && tries > 0) again = setTimeout(() => load(tries - 1), 45000);
        })
        .catch(() => !gone && setCtx((c) => ({ ...c, status: 'off' })));
    load(4);
    return () => {
      gone = true;
      clearTimeout(again);
    };
  }, [key]);

  return ctx;
}

// The lines and likely cause for one month, for the month explorer
export function whyForMonth(ctx, satMonth) {
  if (!ctx || ctx.status !== 'ready' || !satMonth) return null;
  return whyFor({
    month: satMonth.month,
    satMonth,
    normal: ctx.normal[satMonth.month],
    normalStatus: ctx.normalStatus,
    weather: ctx.weather[satMonth.month],
    air: ctx.air[satMonth.month]
  });
}

// Rain, ground and air colours for the month map
export function layersForMonth(ctx, month) {
  if (!ctx || ctx.status !== 'ready' || !month) return {};
  return mapLayers({ month, weather: ctx.weather[month], air: ctx.air[month] });
}

// The pitch's rain, ground or air through the months, for the chart under the area map
export function seriesForMonths(ctx, kind, months) {
  if (!ctx || ctx.status !== 'ready') return [];
  return layerSeries({ kind, months, weather: ctx.weather, air: ctx.air });
}

// "Why June looks like this" under the month in the month explorer
export function WhyBox({ month, why }) {
  if (!why?.lines.length) return null;
  return (
    <div className="why-box">
      <h5>Why {monthLabel(month, true)} looks like this</h5>
      <ul className="why-lines">
        {why.lines.map((l) => (
          <li key={l.text} className={l.tone}>{l.text}</li>
        ))}
      </ul>
      {why.causes && (
        <div className="why-cause">
          <strong>Likely cause</strong>
          {why.causes.map((c) => <p key={c}>{c}</p>)}
        </div>
      )}
    </div>
  );
}

const Cell = ({ c }) => (c ? <span className={`why-cell ${c.tone}`}>{c.text}</span> : <span className="muted">Not known</span>);

// The printable table: every month in the report with its rain, ground, air and how sure the reading is
export function RainSoilAir({ ctx, months }) {
  if (ctx.status === 'loading') return <Loader size="inline" label="Reading the rain, ground and air near the pitch" />;
  if (ctx.status !== 'ready') return <p className="muted small">Rain, ground and air are not available for this pitch right now.</p>;

  const rows = months
    .filter((m) => ctx.weather[m.month] || ctx.normal[m.month])
    .map((m) => monthCells({ month: m.month, satMonth: m, normal: ctx.normal[m.month], weather: ctx.weather[m.month], air: ctx.air[m.month] }));
  if (!rows.length) return <p className="muted small">No rain or ground readings for these months yet.</p>;
  const below = rows.filter((r) => r.causes);

  return (
    <>
      <p className="small">
        Each month against how this pitch usually looks at that time of year, with the rain, ground wetness and air
        near the pitch. It helps tell weather from wear when a month looks weak.
      </p>
      {ctx.normalStatus === 'working' && (
        <p className="muted small">We are still reading this pitch's past years to learn its normal. This fills in over the next few minutes.</p>
      )}
      <table className="tr-months why-table">
        <thead>
          <tr>
            <th>Month</th>
            <th>Against its normal</th>
            <th>Rain</th>
            <th>Ground at root depth</th>
            <th>Air</th>
            <th>How sure</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.month}>
              <td>{monthLabel(r.month, true)}</td>
              <td><Cell c={r.turf} /></td>
              <td><Cell c={r.rain} /></td>
              <td><Cell c={r.soil} /></td>
              <td><Cell c={r.air} /></td>
              <td><Cell c={r.sure} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {below.length > 0 && (
        <div className="why-causes">
          {below.map((r) => (
            <div key={r.month} className="why-cause">
              <strong>Likely cause in {monthLabel(r.month, true)}</strong>
              {r.causes.map((c) => <p key={c}>{c}</p>)}
            </div>
          ))}
        </div>
      )}
      <p className="muted small">
        Rain, temperature and ground wetness from NASA POWER estimates for the area, with the usual since 2001. Air from
        the Copernicus CAMS European air quality model. Ground wetness is how full the soil is at root depth: 100% is waterlogged.
      </p>
    </>
  );
}
