// oramara/frontend/src/pages/admin/FactoryFlow.jsx
// Live process flow of the factory: click a stage for its machine, or run a batch and watch the
// SCADA tags move. The batch timings and weights come from the plant model, so they follow the sliders.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt } from '../../config/factory.js';
import Select from '../../components/Select.jsx';

// Three drawings of the same plant. Wide: the loop of two rows used on computers.
// Tall: one column top to bottom for phones held upright, so the boxes stay big enough to tap.
const WIDE = {
  viewBox: '50 55 1155 355',
  pos: {
    intake: { x: 70, y: 90 },
    wash: { x: 290, y: 90 },
    cut: { x: 510, y: 90 },
    react: { x: 730, y: 90 },
    separate: { x: 950, y: 90 },
    cool: { x: 950, y: 300 },
    stabilise: { x: 730, y: 300 },
    store: { x: 510, y: 300 },
    fill: { x: 290, y: 300 },
    residue: { x: 1040, y: 195 }
  },
  box: () => ({ w: 150, h: 72 }),
  // Lines between stages: from, to, what moves, drawn path
  links: [
    ['intake', 'wash', 'belt', 'M220,126 L290,126'],
    ['wash', 'cut', 'belt', 'M440,126 L510,126'],
    ['cut', 'react', 'screw', 'M660,126 L730,126'],
    ['react', 'separate', 'pipe', 'M880,126 L950,126'],
    ['separate', 'cool', 'pipe', 'M1000,162 L1000,300'],
    ['separate', 'residue', 'screw', 'M1100,126 L1115,126 L1115,195'],
    ['cool', 'stabilise', 'pipe', 'M950,336 L880,336'],
    ['stabilise', 'store', 'pipe', 'M730,336 L660,336'],
    ['store', 'fill', 'pipe', 'M510,336 L440,336']
  ],
  notes: [
    [70, 76, 'Seaweed in from the harvester'],
    [290, 398, 'Product out: 5 L, 20 L and IBC'],
    [1040, 288, 'Cake to residue bay']
  ]
};

const TALL_ORDER = ['intake', 'wash', 'cut', 'react', 'separate', 'cool', 'stabilise', 'store', 'fill'];
const TALL_KIND = { wash: 'belt', cut: 'belt', react: 'screw' }; // what carries the load into each stage; the rest is pipe
const TALL_X = 20;
const TALL_W = 230;
const TALL_H = 76;
const TALL_TOP = 40;
const TALL_STEP = 112;
const TALL_MID = TALL_X + TALL_W / 2;
const TALL_SIDE = { x: 290, w: 140 }; // residue sits to the right of the separator
const TALL = {
  viewBox: `0 0 450 ${TALL_TOP + TALL_STEP * (TALL_ORDER.length - 1) + TALL_H + 40}`,
  pos: {
    ...Object.fromEntries(TALL_ORDER.map((id, i) => [id, { x: TALL_X, y: TALL_TOP + TALL_STEP * i }])),
    residue: { x: TALL_SIDE.x, y: TALL_TOP + TALL_STEP * TALL_ORDER.indexOf('separate') }
  },
  box: (id) => (id === 'residue' ? { w: TALL_SIDE.w, h: TALL_H } : { w: TALL_W, h: TALL_H }),
  links: [
    ...TALL_ORDER.slice(1).map((id, i) => {
      const y0 = TALL_TOP + TALL_STEP * i + TALL_H;
      const y1 = TALL_TOP + TALL_STEP * (i + 1);
      return [TALL_ORDER[i], id, TALL_KIND[id] || 'pipe', `M${TALL_MID},${y0} L${TALL_MID},${y1}`];
    }),
    (() => {
      const y = TALL_TOP + TALL_STEP * TALL_ORDER.indexOf('separate') + TALL_H / 2;
      return ['separate', 'residue', 'screw', `M${TALL_X + TALL_W},${y} L${TALL_SIDE.x},${y}`];
    })()
  ],
  notes: [
    [TALL_X, TALL_TOP - 12, 'Seaweed in from the harvester'],
    [TALL_X, TALL_TOP + TALL_STEP * (TALL_ORDER.length - 1) + TALL_H + 24, 'Product out: 5 L, 20 L and IBC'],
    [TALL_SIDE.x, TALL_TOP + TALL_STEP * TALL_ORDER.indexOf('separate') + TALL_H + 22, 'Cake to residue bay']
  ]
};

// Middle drawing for phones on their side and small tablets: four boxes a row, snaking down,
// so each box is bigger than in the wide drawing and the whole plant still fits on one screen
const MC = [20, 240, 460, 680]; // column x
const MR = [40, 190, 340]; // row y
const MW = 170;
const MH = 76;
const mx = (c) => MC[c] + MW / 2;
const my = (r) => MR[r] + MH / 2;
const MID = {
  viewBox: '0 0 870 460',
  pos: {
    intake: { x: MC[0], y: MR[0] },
    wash: { x: MC[1], y: MR[0] },
    cut: { x: MC[2], y: MR[0] },
    react: { x: MC[3], y: MR[0] },
    separate: { x: MC[3], y: MR[1] },
    cool: { x: MC[2], y: MR[1] },
    stabilise: { x: MC[1], y: MR[1] },
    store: { x: MC[0], y: MR[1] },
    fill: { x: MC[0], y: MR[2] },
    residue: { x: MC[3], y: MR[2] }
  },
  box: () => ({ w: MW, h: MH }),
  links: [
    ['intake', 'wash', 'belt', `M${MC[0] + MW},${my(0)} L${MC[1]},${my(0)}`],
    ['wash', 'cut', 'belt', `M${MC[1] + MW},${my(0)} L${MC[2]},${my(0)}`],
    ['cut', 'react', 'screw', `M${MC[2] + MW},${my(0)} L${MC[3]},${my(0)}`],
    ['react', 'separate', 'pipe', `M${mx(3)},${MR[0] + MH} L${mx(3)},${MR[1]}`],
    ['separate', 'cool', 'pipe', `M${MC[3]},${my(1)} L${MC[2] + MW},${my(1)}`],
    ['separate', 'residue', 'screw', `M${mx(3)},${MR[1] + MH} L${mx(3)},${MR[2]}`],
    ['cool', 'stabilise', 'pipe', `M${MC[2]},${my(1)} L${MC[1] + MW},${my(1)}`],
    ['stabilise', 'store', 'pipe', `M${MC[1]},${my(1)} L${MC[0] + MW},${my(1)}`],
    ['store', 'fill', 'pipe', `M${mx(0)},${MR[1] + MH} L${mx(0)},${MR[2]}`]
  ],
  notes: [
    [MC[0], MR[0] - 12, 'Seaweed in from the harvester'],
    [MC[0], MR[2] + MH + 24, 'Product out: 5 L, 20 L and IBC'],
    [MC[3], MR[2] + MH + 24, 'Cake to residue bay']
  ]
};

// Which drawing fits the space: tall under 640 px wide, middle under 1000 px, wide above that
const TALL_BELOW = 640;
const MID_BELOW = 1000;
const layoutFor = (w) => (w < TALL_BELOW ? 'tall' : w < MID_BELOW ? 'mid' : 'wide');

// The batch, step by step. Minutes are simulated plant time.
function buildSteps(b, v, names = {}) {
  const steps = [
    { id: 'tip', name: 'Harvester tips the load into the weighed hopper', min: 5, active: ['intake'] },
    { id: 'drain', name: 'Draining sea water through the false floor', min: 10, active: ['intake'] },
    { id: 'rinse', name: 'Three rinse cycles in the hopper', min: 8, active: ['intake'] },
    { id: 'feed', name: 'Hopper lifts and tips; washing, dewatering and cutting into the buffer hopper', min: Math.max(15, b.fillH * 60), active: ['intake', 'wash', 'cut'] },
    { id: 'dose', name: 'Preheated water and KOH metered in, seaweed dropped into the reactor', min: 12, active: ['cut', 'react'] },
    { id: 'heat', name: `Heating to ${v.tempC} °C with steam in the jacket`, min: Math.max(10, b.heatH * 60), active: ['react'] },
    { id: 'hold', name: `Holding at ${v.tempC} °C with the agitator running`, min: v.holdH * 60, active: ['react'] },
    { id: 'decant', name: 'Pumping to the separator; cake out, extract through heat recovery', min: Math.max(15, b.decantH * 60), active: ['react', 'separate', 'cool', 'residue'] },
    { id: 'stab', name: 'Trim pH and solids, sample to the lab, wait for release', min: 30, active: ['stabilise'] },
    { id: 'store', name: 'Released: transfer to a storage tank', min: 20, active: ['stabilise', 'store'] },
    { id: 'fill', name: 'Filling IBC and drums', min: 40, active: ['store', 'fill'] },
    { id: 'cip', name: 'CIP rinse of reactor and lines, ready for the next batch', min: b.cipH * 60, active: ['react', 'separate'] }
  ];
  // A cold steep has no heating step at all
  const kept = v.heatSource === 'none' ? steps.filter((s) => s.id !== 'heat') : steps;
  return kept.map((s) => (names[s.id] ? { ...s, name: names[s.id] } : s));
}

// Tag values at a given minute of the batch
function tagsAt(t, steps, b, v) {
  const starts = [];
  let acc = 0;
  for (const s of steps) {
    starts.push(acc);
    acc += s.min;
  }
  const total = acc;
  const found = starts.findIndex((st, i) => t < st + steps[i].min);
  const idx = found === -1 ? steps.length - 1 : found;
  const p = (id) => {
    const i = steps.findIndex((s) => s.id === id);
    if (i === -1) return t >= starts[steps.findIndex((s) => s.id === 'hold')] ? 1 : 0;
    return Math.max(0, Math.min(1, (t - starts[i]) / steps[i].min));
  };
  const S = b.seaweed;
  const seaWater = S * 0.06;
  // Intake hopper weight
  let hopper = (S + seaWater) * p('tip') - seaWater * p('drain');
  hopper += S * 0.04 * Math.sin(Math.PI * p('rinse')); // rinse water on and off
  hopper = hopper * (1 - p('feed'));
  const buffer = S * p('feed') * (1 - p('dose'));
  const liquorMass = b.liquor + b.insoluble;
  const reactor = (b.water + b.koh + S * p('dose') + b.carry) * p('dose') * (1 - p('decant'));
  // Temperature: mix temperature after dosing, then heat, hold, cool off in the pipe
  const mixT = (b.water * b.waterIn + S * 10) / (b.water + S);
  let temp = 12;
  if (p('dose') > 0) temp = 12 + (mixT - 12) * p('dose');
  if (p('heat') > 0) temp = mixT + (v.tempC - mixT) * (1 - Math.exp(-4 * p('heat'))) / (1 - Math.exp(-4));
  if (p('hold') > 0) temp = v.tempC - 0.6 * Math.sin(p('hold') * 9);
  if (p('decant') > 0) temp = v.tempC - 3 * p('decant');
  if (p('decant') >= 1) temp = 20;
  const coldPh = 12.3 - 1.8 * p('hold');
  const hotPh = 12.6 - 2.2 * (0.6 * p('heat') + 0.4 * p('hold'));
  const ph = p('dose') > 0 ? (v.kohPct > 0 ? (v.heatSource === 'none' ? coldPh : hotPh) : 6.8) : 7;
  const agitator = p('dose') > 0 && p('decant') < 1 ? (p('heat') > 0 ? 42 : 30) : 0;
  const cake = b.cake * p('decant');
  const stab = b.product * p('decant') * (1 - p('store'));
  const store = b.product * p('store') * (1 - p('fill') * 0.7);
  const ibcs = Math.floor((b.product * 0.7 * p('fill')) / 1000);
  const level = (kg, m3) => Math.min(100, (kg / 1000 / m3) * 100);
  return {
    step: steps[idx],
    idx,
    total,
    tags: [
      ['WT101', 'Intake hopper', `${fmt(Math.max(0, hopper))} kg`],
      ['CT102', 'Rinse conductivity', `${fmt(p('rinse') > 0 && p('rinse') < 1 ? 48 - 40 * p('rinse') : p('rinse') >= 1 ? 6 : 52, 0)} mS/cm`],
      ['WT303', 'Buffer hopper', `${fmt(buffer)} kg`],
      ['WT401', 'Reactor', `${fmt(reactor)} kg`],
      ['TT402', 'Reactor temperature', `${fmt(temp, 1)} °C`],
      ['AT405', 'Reactor pH', p('dose') > 0 && p('decant') < 1 ? fmt(ph, 1) : '..'],
      ['M406', 'Agitator', v.heatSource === 'none' ? (p('dose') > 0 && p('decant') < 1 ? 'once a day' : 'off') : `${agitator} rpm`],
      ['FT502', 'Separator feed', p('decant') > 0 && p('decant') < 1 ? `${fmt(liquorMass / 1000 / Math.max(0.1, b.decantH), 1)} m³/h` : '0 m³/h'],
      ['M505', 'Cake to bay', `${fmt(cake)} kg`],
      ['LT701', 'Stabilisation tank', `${fmt(level(stab, Math.max(2, v.reactorM3)))} %`],
      ['LT801', 'Storage tank A', `${fmt(level(store, Math.max(5, v.reactorM3 * 2)))} %`],
      ['WT901', 'IBCs filled', `${ibcs}`]
    ],
    temp
  };
}

export default function FactoryFlow({ model, values, selected, onSelect, stages, stepNames, readings }) {
  const b = model.batch;
  const steps = useMemo(() => buildSteps(b, values, stepNames), [b, values, stepNames]);
  const total = steps.reduce((s, x) => s + x.min, 0);
  const [t, setT] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(5); // simulated minutes per real second
  const last = useRef(null);
  const wrapRef = useRef(null);
  const [shape, setShape] = useState(() => (typeof window !== 'undefined' ? layoutFor(window.innerWidth) : 'wide'));
  const long = total > 3000; // a cold steep of days needs a faster clock

  useEffect(() => {
    setSpeed((s) => (long ? Math.max(s, 360) : Math.min(s, 40)));
  }, [long]);

  useEffect(() => {
    if (!running) return undefined;
    last.current = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = (now - last.current) / 1000;
      last.current = now;
      setT((x) => {
        const n = x + dt * speed;
        if (n >= total) {
          setRunning(false);
          return total;
        }
        return n;
      });
    }, 100);
    return () => clearInterval(id);
  }, [running, speed, total]);

  // Pick the drawing from the space it actually has, and again when a phone is turned
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const check = () => setShape(layoutFor(el.clientWidth));
    check();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', check);
      return () => window.removeEventListener('resize', check);
    }
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const L = shape === 'tall' ? TALL : shape === 'mid' ? MID : WIDE;

  // Clamp if the sliders shorten the batch
  useEffect(() => {
    if (t > total) setT(total);
  }, [t, total]);

  const state = tagsAt(t, steps, b, values);
  const started = t > 0;
  const active = started && t < total ? new Set(state.step.active) : new Set();

  // Temperature trend over the batch so far
  const trend = useMemo(() => {
    const pts = [];
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const tt = (total * i) / n;
      if (tt > t) break;
      pts.push([tt, tagsAt(tt, steps, b, values).temp]);
    }
    return pts;
  }, [t, total, steps, b, values]);

  const hh = (m) => (m >= 2880
    ? `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`
    : `${Math.floor(m / 60)} h ${String(Math.floor(m % 60)).padStart(2, '0')} m`);

  return (
    <div className="ff">
      <div className="ff-bar">
        <button className="btn btn-small" onClick={() => { if (t >= total) setT(0); setRunning((r) => !r); }}>
          {running ? 'Pause' : t >= total ? 'Run again' : started ? 'Resume' : 'Run a batch'}
        </button>
        <button className="btn btn-ghost btn-small" onClick={() => { setRunning(false); setT(0); }}>Reset</button>
        <label className="ff-speed">
          Speed
          <Select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            <option value={1}>1 minute a second</option>
            <option value={5}>5 minutes a second</option>
            <option value={15}>15 minutes a second</option>
            <option value={40}>40 minutes a second</option>
            {long && <option value={360}>6 hours a second</option>}
            {long && <option value={1440}>1 day a second</option>}
          </Select>
        </label>
        <span className="ff-clock">
          Batch clock <strong>{hh(t)}</strong> of {hh(total)}
        </span>
      </div>

      <div className="ff-progress"><i style={{ width: `${(t / total) * 100}%` }} /></div>
      <p className="ff-step">
        {started ? (
          <>
            <strong>Step {state.idx + 1} of {steps.length}:</strong> {t >= total ? 'Batch finished. Plant ready for the next load.' : state.step.name}
          </>
        ) : (
          <>Press <strong>Run a batch</strong> to watch one load of {fmt(b.seaweed / 1000, 1)} t go through the plant, or click any stage.</>
        )}
      </p>

      <div className="ff-wrap" ref={wrapRef}>
        <svg viewBox={L.viewBox} className={`ff-svg ff-svg-${shape}`} role="img" aria-label="Factory process flow">
          <defs>
            <marker id="ff-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#8aa29d" />
            </marker>
          </defs>
          {L.links.map(([a, c, kind, d]) => {
            const on = active.has(a) && active.has(c);
            return (
              <g key={`${a}-${c}`}>
                <path d={d} className={`ff-link ff-${kind}`} markerEnd="url(#ff-arrow)" />
                {on && <path d={d} className={`ff-flow ff-flow-${kind}`} />}
              </g>
            );
          })}
          {stages.map((s) => {
            const P = L.pos[s.id];
            const B = L.box(s.id);
            const on = active.has(s.id);
            const sel = selected === s.id;
            return (
              <g
                key={s.id}
                transform={`translate(${P.x},${P.y})`}
                className={`ff-node${on ? ' on' : ''}${sel ? ' sel' : ''}`}
                onClick={() => onSelect(s.id)}
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onSelect(s.id)}
              >
                <rect width={B.w} height={B.h} rx="10" />
                <text x="10" y="22" className="ff-no">{s.no}</text>
                <text x={s.no >= 10 ? 32 : 26} y="22" className="ff-name">{s.short}</text>
                {/* Icons are drawn for a 150 wide box, so wider boxes centre them */}
                <g transform={`translate(${(B.w - 150) / 2},${(B.h - 72) / 2})`}>
                  <StageIcon id={s.id} />
                </g>
                {on && <circle cx={B.w - 12} cy="12" r="5" className="ff-led" />}
              </g>
            );
          })}
          {L.notes.map(([x, y, text]) => (
            <text key={text} x={x} y={y} className="ff-note">{text}</text>
          ))}
        </svg>

        <aside className="ff-scada">
          <div>
            <h4>{readings.title}</h4>
            <div className="ff-tags">
              {state.tags.map(([tag, name, val]) => (
                <div key={tag} className={`ff-tagrow${readings.codes ? '' : ' nocode'}`}>
                  {readings.codes && <span className="ff-tag">{tag}</span>}
                  <span className="ff-tagname">{readings.names?.[tag] || name}</span>
                  <span className="num">{val}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h4>{values.level === 1 ? 'Brew temperature' : values.level === 2 ? 'Vat temperature' : 'Reactor temperature'}</h4>
            <svg viewBox="0 0 240 90" className="ff-trend">
              <line x1="0" y1="80" x2="240" y2="80" stroke="#dde6e4" />
              <line x1="0" y1={80 - (values.tempC / 100) * 75} x2="240" y2={80 - (values.tempC / 100) * 75} stroke="#d9b25a" strokeDasharray="4 3" />
              <polyline
                fill="none"
                stroke="#12403f"
                strokeWidth="2"
                points={trend.map(([tt, temp]) => `${(tt / total) * 240},${80 - (temp / 100) * 75}`).join(' ')}
              />
              <text x="2" y={76 - (values.tempC / 100) * 75} className="ff-trend-label">{values.heatSource === 'none' ? `${values.tempC} °C shed, no heat` : `${values.tempC} °C set point`}</text>
            </svg>
          </div>
        </aside>
      </div>
    </div>
  );
}

// Small line drawings of each machine inside its box
function StageIcon({ id }) {
  const c = 'ff-icon';
  switch (id) {
    case 'intake':
      return (
        <g className={c} transform="translate(45,30)">
          <path d="M0,0 L60,0 L50,30 L10,30 Z" />
          <line x1="5" y1="34" x2="55" y2="34" />
          <circle cx="12" cy="38" r="2" /><circle cx="48" cy="38" r="2" />
        </g>
      );
    case 'wash':
      return (
        <g className={c} transform="translate(40,32)">
          <rect x="0" y="4" width="70" height="26" rx="13" />
          <path d="M10,0 L10,4 M30,0 L30,4 M50,0 L50,4" />
        </g>
      );
    case 'cut':
      return (
        <g className={c} transform="translate(55,30)">
          <circle cx="20" cy="18" r="16" />
          <path d="M20,2 L20,34 M4,18 L36,18 M9,7 L31,29 M31,7 L9,29" />
        </g>
      );
    case 'react':
      return (
        <g className={c} transform="translate(55,28)">
          <path d="M0,4 L40,4 L40,30 Q20,42 0,30 Z" />
          <path d="M20,-2 L20,28 M12,28 L28,28" />
        </g>
      );
    case 'separate':
      return (
        <g className={c} transform="translate(35,34)">
          <path d="M0,6 L60,6 L80,14 L60,22 L0,22 Z" />
          <line x1="-4" y1="14" x2="84" y2="14" />
        </g>
      );
    case 'cool':
      return (
        <g className={c} transform="translate(50,30)">
          {[0, 8, 16, 24, 32, 40].map((x) => <rect key={x} x={x} y="0" width="5" height="34" />)}
        </g>
      );
    case 'stabilise':
    case 'store':
      return (
        <g className={c} transform="translate(60,26)">
          <rect x="0" y="0" width="30" height="38" rx="6" />
          <line x1="0" y1="20" x2="30" y2="20" />
        </g>
      );
    case 'fill':
      return (
        <g className={c} transform="translate(38,32)">
          <rect x="0" y="6" width="16" height="22" rx="2" />
          <rect x="22" y="2" width="20" height="26" rx="2" />
          <rect x="48" y="0" width="30" height="28" />
        </g>
      );
    case 'residue':
      return (
        <g className={c} transform="translate(50,34)">
          <path d="M0,24 L20,4 L40,18 L54,8 L54,24 Z" />
        </g>
      );
    default:
      return null;
  }
}
