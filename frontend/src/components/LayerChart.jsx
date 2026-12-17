// oramara/frontend/src/components/LayerChart.jsx
// The pitch's rain, ground wetness or air through the months, under the area map. Rain is a bar a month with a dark
// tick for the usual; ground is a line with the usual dashed; air is a row of marks, each with its word.
// Click a month to show it on the map.
import { useEffect, useRef, useState } from 'react';
import { monthLabel } from './NdviChart.jsx';
import { SCALES } from '../config/pitchCauses.js';

const H = 170;
const PAD = { l: 34, r: 8, t: 14, b: 26 };
const INK = '#586a6b';
const GRID = '#e3e9e7';
const SEA = '#2f6f9f';

export default function LayerChart({ kind, series, selected, onPick }) {
  // Drawn at the width it is shown at, so the words stay the same size on a phone and a wide screen
  const box = useRef(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    if (!box.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  if (!series?.length || series.every((s) => s.value === null)) return <div ref={box} />;
  const n = series.length;
  const band = (W - PAD.l - PAD.r) / n;
  const x = (i) => PAD.l + band * i + band / 2;
  const short = (m) => monthLabel(m).split(' ')[0].slice(0, band < 30 ? 1 : 3);

  if (kind === 'air') {
    return (
      <figure className="layer-chart" ref={box}>
        <figcaption>Air near the pitch, month by month</figcaption>
        <svg viewBox={`0 0 ${W} 84`} role="img" aria-label="Air near the pitch each month">
          {series.map((s, i) => {
            const step = s.value === null ? null : SCALES.air[s.value];
            return (
              <g key={s.month} className={`lc-hit ${s.month === selected ? 'on' : ''}`} onClick={() => onPick?.(s.month)}>
                <rect x={x(i) - band / 2} y={0} width={band} height={84} fill="transparent" />
                <title>{`${monthLabel(s.month, true)}: ${step ? step.word : 'no reading'}`}</title>
                {s.month === selected && <rect x={x(i) - band / 2 + 2} y={2} width={band - 4} height={80} rx={6} fill="#eef4f3" />}
                <circle cx={x(i)} cy={30} r={8} fill={step ? step.color : '#d6dcdb'} stroke="#fff" strokeWidth={2} />
                <text x={x(i)} y={56} textAnchor="middle" fontSize="10" fill={INK}>{step ? step.word : 'None'}</text>
                <text x={x(i)} y={74} textAnchor="middle" fontSize="11" fill={s.month === selected ? '#0d1f22' : INK} fontWeight={s.month === selected ? 700 : 400}>{short(s.month)}</text>
              </g>
            );
          })}
        </svg>
      </figure>
    );
  }

  const vals = series.flatMap((s) => [s.value, s.usual]).filter((v) => v !== null && v !== undefined);
  const top = kind === 'soil' ? 100 : Math.max(10, Math.ceil(Math.max(...vals) / 50) * 50);
  const bottom = kind === 'soil' ? Math.max(0, Math.floor((Math.min(...vals) - 5) / 10) * 10) : 0;
  const y = (v) => PAD.t + (H - PAD.t - PAD.b) * (1 - (v - bottom) / (top - bottom));
  const ticks = [bottom, (bottom + top) / 2, top];
  const unit = kind === 'soil' ? '%' : ' mm';
  const line = (key) =>
    series
      .map((s, i) => (s[key] === null || s[key] === undefined ? null : `${x(i)},${y(s[key])}`))
      .filter(Boolean)
      .join(' ');

  return (
    <figure className="layer-chart" ref={box}>
      <figcaption>
        {kind === 'rain' ? 'Rain at the pitch each month' : 'Ground wetness at root depth each month'}
        <span className="lc-key">
          <i className={kind === 'rain' ? 'bar' : 'line'} /> {kind === 'rain' ? 'This year' : 'This year'}
          <i className="usual" /> Usual
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={kind === 'rain' ? 'Rain each month against the usual' : 'Ground wetness each month against the usual'}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={PAD.l - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill={INK}>{Math.round(t)}{kind === 'soil' ? '%' : ''}</text>
          </g>
        ))}
        {kind === 'rain' &&
          series.map((s, i) =>
            s.value === null ? null : (
              <rect
                key={s.month}
                x={x(i) - Math.min(18, band * 0.32)}
                y={y(s.value)}
                width={Math.min(36, band * 0.64)}
                height={Math.max(0, y(0) - y(s.value))}
                rx={4}
                fill={SEA}
                opacity={s.month === selected ? 1 : 0.55}
              />
            )
          )}
        {kind === 'rain' &&
          series.map((s, i) =>
            s.usual === null ? null : (
              <line key={`u${s.month}`} x1={x(i) - Math.min(22, band * 0.4)} x2={x(i) + Math.min(22, band * 0.4)} y1={y(s.usual)} y2={y(s.usual)} stroke="#0d1f22" strokeWidth={2} />
            )
          )}
        {kind === 'soil' && <polyline points={line('usual')} fill="none" stroke="#0d1f22" strokeWidth={1.5} strokeDasharray="4 4" />}
        {kind === 'soil' && <polyline points={line('value')} fill="none" stroke={SEA} strokeWidth={2} />}
        {kind === 'soil' &&
          series.map((s, i) =>
            s.value === null ? null : (
              <circle key={s.month} cx={x(i)} cy={y(s.value)} r={s.month === selected ? 6 : 4} fill={SEA} stroke="#fff" strokeWidth={2} />
            )
          )}
        {series.map((s, i) => {
          const sel = s.month === selected;
          return (
            <g key={`h${s.month}`} className="lc-hit" onClick={() => onPick?.(s.month)}>
              <rect x={x(i) - band / 2} y={0} width={band} height={H} fill="transparent" />
              <title>
                {`${monthLabel(s.month, true)}: ${s.value === null ? 'no reading' : `${s.value}${unit}${s.partial ? ' so far' : ''}`}${s.usual != null ? `, usually ${s.usual}${unit}` : ''}`}
              </title>
              {sel && s.value !== null && (
                <text x={x(i)} y={Math.max(11, y(Math.max(s.value, s.usual ?? 0)) - 6)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0d1f22">
                  {s.value}{unit}
                </text>
              )}
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill={sel ? '#0d1f22' : INK} fontWeight={sel ? 700 : 400}>{short(s.month)}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
