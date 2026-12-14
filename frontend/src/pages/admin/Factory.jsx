// oramara/frontend/src/pages/admin/Factory.jsx
// Digital model of the first Oramara seaweed biostimulant factory: live process flow, batch maths,
// machines, controls, shed layout, utilities, money and residue. Every figure recalculates from the
// settings panel and is marked as sourced or estimate. Data and maths live in config/factory.js.
import { useEffect, useMemo, useState } from 'react';
import {
  COMPLIANCE, GROWTH, DEFAULTS, HEAT_SOURCES, INPUTS, PRESETS, SEPARATIONS, SOURCES, computePlant, euro, fmt, isCold, money
} from '../../config/factory.js';
import { levelCapex, levelView } from '../../config/factoryLevels.js';
import { PLAN_NOTES, planRows, seasonRows } from '../../config/factoryPlan.js';
import { fiveYears } from '../../config/yearPlan.js';
import FactoryYears from './FactoryYears.jsx';
import FactoryFlow from './FactoryFlow.jsx';
import FactoryShed from './FactoryShed.jsx';
import './factory.css';
import Select from '../../components/Select.jsx';

const TABS = [
  { id: 'flow', name: 'Process' },
  { id: 'growth', name: 'Growth levels' },
  { id: 'years', name: 'Yearly objectives' },
  { id: 'numbers', name: 'Batch maths' },
  { id: 'machines', name: 'Machines' },
  { id: 'controls', name: 'Controls' },
  { id: 'shed', name: 'Shed' },
  { id: 'utilities', name: 'Utilities and staff' },
  { id: 'money', name: 'Money' },
  { id: 'residue', name: 'Residue' },
  { id: 'sources', name: 'Sources' }
];

const STORE_KEY = 'oramara-factory-settings';

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    return saved ? { ...DEFAULTS, ...saved } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

// Citation links like [4] [5], or an Estimate pill
function Src({ ids }) {
  if (!ids || ids.length === 0) return <Est />;
  return (
    <span className="fx-src">
      {ids.map((id) => (
        <a key={id} href={`#src-${id}`} title={SOURCES.find((s) => s.id === id)?.title}>[{id}]</a>
      ))}
    </span>
  );
}
// Text with [n] source numbers turned into links
function Cited({ text }) {
  const parts = text.split(/(\[\d+\])/);
  return parts.map((p, i) => {
    const m = p.match(/^\[(\d+)\]$/);
    return m ? <Src key={i} ids={[Number(m[1])]} /> : <span key={i}>{p}</span>;
  });
}
function Est({ label = 'Estimate' }) {
  return <span className="fx-est">{label}</span>;
}

// Log scale sliders for inputs that span many orders of magnitude (sales, staff)
const LOG_FLOOR = 0.5;
function logPos(v, inp) {
  const lo = Math.log10(Math.max(inp.min, LOG_FLOOR));
  const hi = Math.log10(inp.max);
  return v <= inp.min ? 0 : (Math.log10(Math.max(v, LOG_FLOOR)) - lo) / (hi - lo);
}
function logValue(pos, inp) {
  if (pos <= 0) return inp.min;
  const lo = Math.log10(Math.max(inp.min, LOG_FLOOR));
  const hi = Math.log10(inp.max);
  const raw = Math.pow(10, lo + pos * (hi - lo));
  const step = raw >= 1e6 ? 100000 : raw >= 1e5 ? 5000 : raw >= 1e4 ? 1000 : raw >= 100 ? 10 : inp.step;
  return Math.min(inp.max, Math.max(inp.min, Math.round(raw / step) * step));
}

function Slider({ name, values, set, format }) {
  const inp = INPUTS[name];
  const val = values[name];
  return (
    <label className="fx-slider">
      <span className="fx-slider-top">
        <span>{inp.label}</span>
        <strong>{format ? format(val) : `${fmt(val, inp.step < 1 ? 1 : 0)}${inp.unit ? ` ${inp.unit}` : ''}`}</strong>
      </span>
      {inp.log ? (
        <input
          type="range"
          min="0"
          max="1000"
          step="1"
          value={Math.round(logPos(val, inp) * 1000)}
          onChange={(e) => set(name, logValue(Number(e.target.value) / 1000, inp))}
        />
      ) : (
        <input type="range" min={inp.min} max={inp.max} step={inp.step} value={val} onChange={(e) => set(name, Number(e.target.value))} />
      )}
      {inp.note && <small>{inp.note} {inp.src === 'estimate' && <Est />}</small>}
    </label>
  );
}

function Toggle({ name, values, set }) {
  const inp = INPUTS[name];
  return (
    <label className="fx-toggle">
      <input type="checkbox" checked={!!values[name]} onChange={(e) => set(name, e.target.checked)} />
      <span>
        <strong>{inp.label}</strong>
        <small>{inp.note}</small>
      </span>
    </label>
  );
}

export default function Factory() {
  const [values, setValues] = useState(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [tab, setTab] = useState('flow');
  const [selected, setSelected] = useState('react');
  const [usedDecanter, setUsedDecanter] = useState(true);
  const [ioFilter, setIoFilter] = useState('all');
  const [level, setLevel] = useState(1);

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(values));
    } catch {
      /* private mode */
    }
  }, [values]);

  const set = (k, v) => setValues((old) => ({ ...old, [k]: v }));
  const applyPreset = (id) => setValues((old) => ({ ...old, ...PRESETS[id].values, level: PRESETS[id].level }));

  const model = useMemo(() => computePlant(values), [values]);
  const levelInfo = GROWTH.find((g) => g.level === values.level);
  const view = useMemo(() => levelView(values.level), [values.level]);
  const { stages: STAGES, shed: SHED, utilities: UTILITIES, staff: STAFF, control: CONTROL_CHOICE, io: IO_LIST, residue: RESIDUE } = view;
  const capex = useMemo(() => levelCapex(values, usedDecanter, levelInfo), [values, usedDecanter, levelInfo]);
  const floorM2 = SHED.length * SHED.width;
  const cash = useMemo(() => money(values, model, capex), [values, model, capex]);
  const b = model.batch;
  const stage = STAGES.find((s) => s.id === selected);

  const cold = isCold(values);
  const reactSettings = cold
    ? [
        `${fmt(b.seaweed)} kg finely chopped seaweed, ${fmt(b.water)} L cold water, ${fmt(b.koh)} kg KOH dissolved first`,
        `No heat: steep ${fmt(values.holdH / 24, 0)} days at shed temperature (about ${values.tempC} °C)`,
        'Stir each IBC for a few minutes once a day and write down the pH',
        'Lid on to keep rain, dirt and flies out'
      ]
    : values.level === 1
    ? [
        `${fmt(b.seaweed)} kg chopped seaweed, ${fmt(b.water)} L water, ${fmt(b.koh)} kg KOH dissolved first`,
        `Heat to ${values.tempC} °C on a timer (about ${fmt(b.heatH, 1)} h), hold ${values.holdH} h`,
        'Stir with the paddle mixer for 5 minutes every hour',
        'Lid on and jacket wrapped to keep the heat in'
      ]
    : [
        `${fmt(b.seaweed)} kg cut seaweed, ${fmt(b.water)} L water at ${fmt(b.waterIn)} °C, ${fmt(b.koh)} kg KOH`,
        `Heat to ${values.tempC} °C (about ${fmt(b.heatH, 1)} h), hold ${values.holdH} h`,
        'Agitator 30 to 45 rpm, slower while filling',
        `pH starts near ${values.kohPct > 0 ? '12.5' : '7'} and falls as the seaweed uses up the alkali`,
        ...(values.level >= 3 ? ['Vent through a small condenser so no steam fills the hall'] : [])
      ];

  const ioCounts = IO_LIST.reduce((acc, r) => {
    r[2].split(',').map((t) => t.trim()).forEach((t) => { acc[t] = (acc[t] || 0) + 1; });
    return acc;
  }, {});
  const ioRows = ioFilter === 'all' ? IO_LIST : IO_LIST.filter((r) => r[4] === ioFilter);
  const capexGroups = [...new Set(capex.lines.map((l) => l.group))];
  const days = Math.ceil(model.daysNeeded);
  const tooBig = model.year.litres > values.salesTarget * 4;

  return (
    <div className="fx">
      <header className="fx-head">
        <div>
          <p className="fx-kicker">Factory model</p>
          <h1>Oramara seaweed biostimulant factory</h1>
          <p className="fx-lede">
            Fresh Ascophyllum in, liquid biostimulant out in 5 L, 20 L and IBC. Pick a level, then use the tabs. Numbers in brackets are sources;
            <Est /> marks our own estimates.
          </p>
        </div>
      </header>

      <section className="fx-levels" aria-label="Factory level">
        {GROWTH.map((g) => (
          <button key={g.level} className={`fx-level${values.level === g.level ? ' on' : ''}`} onClick={() => applyPreset(`l${g.level}`)}>
            <b>{g.level}</b>
            <span>
              <strong>{g.name}</strong>
              <small>{fmt(g.capacityL)} L a year, up to {euro(g.capacityL * g.price)}</small>
            </span>
          </button>
        ))}
      </section>
      <div className="fx-level-bar">
      <p className="fx-level-note">
        {levelInfo ? <>Showing <strong>level {levelInfo.level}, {levelInfo.name}</strong>: {levelInfo.tagline.toLowerCase()}.</> : <>Your own settings.</>}
      </p>
        <button className={`btn btn-small ${showSettings ? '' : 'btn-ghost'}`} onClick={() => setShowSettings((x) => !x)} aria-expanded={showSettings}>
          {showSettings ? 'Hide settings' : 'Adjust settings'}
        </button>
      </div>

      {showSettings && (
      <section className="fx-settings">
        <div className="fx-settings-head"><h3>Plant settings</h3><span className="fx-muted">Every tab recalculates as you change these.</span></div>
        <div className="fx-settings-cols">
        <div className="fx-group">
          <h4>Size and hours</h4>
          <Slider name="reactorM3" values={values} set={set} />
          <Slider name="reactors" values={values} set={set} />
          <Slider name="hoursPerDay" values={values} set={set} />
          <Slider name="daysPerWeek" values={values} set={set} />
          <Slider name="weeksPerYear" values={values} set={set} />
          <Slider name="plants" values={values} set={set} />
        </div>
        <div className="fx-group">
          <h4>Recipe</h4>
          <Slider name="dryMatter" values={values} set={set} />
          <Slider name="waterRatio" values={values} set={set} />
          <Slider name="kohPct" values={values} set={set} />
          <Slider name="tempC" values={values} set={set} />
          <Slider name="holdH" values={values} set={set} format={(h) => (h >= 48 ? `${fmt(h / 24, 1)} days` : `${fmt(h, 1)} h`)} />
          <Slider name="targetSolids" values={values} set={set} />
        </div>
        <div className="fx-group">
          <h4>Kit</h4>
          <label className="fx-select">
            <span>{INPUTS.separation.label}</span>
            <Select value={values.separation} onChange={(e) => set('separation', e.target.value)}>
              {Object.entries(SEPARATIONS).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
            </Select>
          </label>
          <label className="fx-select">
            <span>{INPUTS.heatSource.label}</span>
            <Select
              value={values.heatSource}
              onChange={(e) => {
                const next = e.target.value;
                // Switching between a cold steep and a heated brew also moves temperature and time to sensible values
                if (next === 'none' && !cold) setValues((x) => ({ ...x, heatSource: next, tempC: 12, holdH: 168, heatRecovery: false }));
                else if (next !== 'none' && cold) setValues((x) => ({ ...x, heatSource: next, tempC: 85, holdH: 3 }));
                else set('heatSource', next);
              }}
            >
              {Object.entries(HEAT_SOURCES).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
            </Select>
            <small>{HEAT_SOURCES[values.heatSource].note}</small>
          </label>
          {!cold && <Slider name="boilerKW" values={values} set={set} />}
          {!cold && <Toggle name="heatRecovery" values={values} set={set} />}
          <Toggle name="evaporator" values={values} set={set} />
        </div>
        </div>
        <button className="btn btn-ghost btn-small" onClick={() => setValues(DEFAULTS)}>Back to the first factory settings</button>
      </section>
      )}

      <section className="fx-kpis">
        <div className="fx-kpi"><span>Seaweed a batch</span><strong>{fmt(b.seaweed / 1000, 2)} t</strong><small>{values.reactors} × {values.reactorM3} m³ {values.level === 1 ? 'IBC' : 'reactor'}{model.plants > 1 ? `, ${model.plants} plants` : ''}</small></div>
        <div className="fx-kpi"><span>Product a batch</span><strong>{fmt(b.litres)} L</strong><small>{fmt(b.finalSolids * 100, 1)}% solids, {fmt(b.litresPerTonne)} L a tonne</small></div>
        <div className="fx-kpi"><span>Capacity a year</span><strong>{model.year.litres >= 1e6 ? `${fmt(model.year.litres / 1e6, 1)}m L` : `${fmt(model.year.litres / 1000)}k L`}</strong><small>{fmt(model.batchesPerYear / values.weeksPerYear, model.batchesPerYear / values.weeksPerYear < 10 ? 1 : 0)} batches a week at full output, {cold ? `${fmt(values.holdH / 24, 0)} day steep` : `${values.weeksPerYear} weeks a year`}</small></div>
        <div className="fx-kpi"><span>Days to make your sales</span><strong>{fmt(days)}</strong><small>for {fmt(values.salesTarget)} L a year</small></div>
        <div className="fx-kpi"><span>Build cost</span><strong>{euro(capex.total[0])} to {euro(capex.total[1])}</strong><small>{capex.byLevel ? `level ${values.level} range` : 'new kit, leased shed'} <Est /></small></div>
        <div className="fx-kpi"><span>Cost a litre</span><strong>€{fmt(cash.costPerLitre, 2)}</strong><small>to make, at your sales level <Est /></small></div>
      </section>

      <nav className="fx-tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.name}</button>
        ))}
      </nav>

      <div className="fx-body">
        <div className="fx-main">
          {tab === 'flow' && (
            <>
              <FactoryFlow model={model} values={values} selected={selected} onSelect={setSelected} stages={STAGES} stepNames={view.stepNames} readings={view.readings} />
              {stage && (
                <article className="fx-card fx-stage">
                  <div className="fx-stage-head">
                    <span className="fx-stage-no">{stage.no}</span>
                    <div>
                      <h3>{stage.name}</h3>
                      <p className="fx-muted">{stage.size(b, values)}</p>
                    </div>
                    <Src ids={stage.sources} />
                  </div>
                  <p><Cited text={stage.what} /></p>
                  <div className="fx-stage-grid">
                    <div>
                      <h4>Machine</h4>
                      <p>{stage.machine}</p>
                      <h4>Example makes</h4>
                      <p>{stage.makes}</p>
                    </div>
                    <div>
                      <h4>Settings</h4>
                      <ul>{(stage.id === 'react' ? reactSettings : stage.settings).map((x) => <li key={x}>{x}</li>)}</ul>
                      <h4>Human hands</h4>
                      <p>{stage.human}</p>
                    </div>
                  </div>
                </article>
              )}
              <details className="fx-card fx-more">
<summary><h3>Why this process{levelInfo ? ` at level ${levelInfo.level}` : ''}</h3></summary>
                {view.why ? (
                  <ul className="fx-list">{view.why.map((w) => <li key={w}><Cited text={w} /></li>)}</ul>
                ) : (                <ul className="fx-list">
                  <li>Alkaline hydrolysis with KOH at 70 to 100 °C is the most used industrial method and is how Maxicrop, Seasol and Acadian are made <Src ids={[1]} />. KOH also adds potassium, which turf likes.</li>
                  <li>Fresh, not dried, seaweed: no dryer, no dust, and the closest Irish plant (OGT in Kilcar) works from fresh Ascophyllum with washing, chopping, shredding and a decanter <Src ids={[4, 5]} />.</li>
                  <li>Under 100 °C at normal pressure, so the reactor is a vented tank rather than a pressure vessel. Pressurised extraction is possible <Src ids={[3]} /> but adds cost and inspection and did not improve Ascophyllum extracts in the study cited in <Src ids={[1]} />.</li>
                  <li>Cold and acid routes exist (Kelpak uses cold cell burst, BioAtlantis a mild acid) <Src ids={[2, 8]} />. Enzyme extraction takes over 12 hours <Src ids={[2]} />. Set KOH to 0 in the settings to see a water only process.</li>
                  <li>The model starts with one reactor because even one 5 m³ batch a week makes more litres than most first year turf sales need. See <em>Days to make your sales</em> above.</li>
                </ul>
                )}
              </details>
            </>
          )}

          {tab === 'growth' && (
            <GrowthLevels
              level={level}
              setLevel={setLevel}
              onLoad={(id) => { applyPreset(id); setTab('flow'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            />
          )}

          {tab === 'years' && <FactoryYears />}

          {tab === 'numbers' && (
            <>
              <article className="fx-card">
                <h3>One batch, start to finish</h3>
                <p className="fx-muted">
                  Dissolved share of the seaweed dry matter: <strong>{fmt(b.yieldFrac * 100)}%</strong>. {cold ? (
                    <>
                      With no heat the same model runs much slower (about half the speed for every 10 °C colder) and the KOH takes out far less alginate, so a
                      week long cold steep gives a weaker extract than a few hours hot <Src ids={[22, 23, 24]} /> <Est label="Model" />. A trial batch will set the real number.
                    </>
                  ) : (
                    <>
                      This comes from a simple model fitted to the OGT water only trial (about 46% at 65 °C for 7 hours) and the usual alkaline
                      conditions <Src ids={[1, 5, 6]} /> <Est label="Model" />. A trial batch will set the real number.
                    </>
                  )}
                </p>
                <table className="table fx-table">
                  <thead><tr><th>Step</th><th className="num">Amount</th><th>Basis</th></tr></thead>
                  <tbody>
                    <tr><td>Fresh seaweed in</td><td className="num">{fmt(b.seaweed)} kg</td><td>Fills the reactor to 80% with water and KOH <Est /></td></tr>
                    <tr><td>of which dry matter</td><td className="num">{fmt(b.dryM)} kg</td><td>{values.dryMatter}% dry matter <Est /></td></tr>
                    <tr><td>Water added</td><td className="num">{fmt(b.water)} L</td><td>{values.waterRatio} L per kg <Src ids={[5, 6]} /></td></tr>
                    <tr><td>Potassium hydroxide</td><td className="num">{fmt(b.koh)} kg</td><td>{values.kohPct}% of fresh weight <Src ids={[6]} /></td></tr>
                    <tr><td>Solids dissolved (incl. KOH)</td><td className="num">{fmt(b.dissolved)} kg</td><td>{fmt(b.yieldFrac * 100)}% of dry matter plus the KOH</td></tr>
                    <tr><td>{cold ? 'Brew in the IBC' : 'Hot liquor in the reactor'}</td><td className="num">{fmt(b.liquor)} kg</td><td>{fmt(b.madeSolids * 100, 1)}% solids as made</td></tr>
                    <tr><td>Cake out of the separator</td><td className="num">{fmt(b.cake)} kg</td><td>{fmt(SEPARATIONS[values.separation].cakeDM * 100)}% solids cake <Est /></td></tr>
                    <tr><td>Clear extract</td><td className="num">{fmt(b.centrate)} kg</td><td>After separator and 50 µm filters</td></tr>
                    {b.evaporated > 0 && <tr><td>Water taken off in the evaporator</td><td className="num">{fmt(b.evaporated)} kg</td><td>To reach {values.targetSolids}% <Src ids={[4]} /></td></tr>}
                    {b.dilution > 0 && <tr><td>Water added to standardise</td><td className="num">{fmt(b.dilution)} kg</td><td>Down to {values.targetSolids}%</td></tr>}
                    <tr className="fx-total"><td>Finished product</td><td className="num">{fmt(b.litres)} L</td><td>{fmt(b.finalSolids * 100, 1)}% solids, specific gravity {fmt(b.sg, 2)} <Est /></td></tr>
                    <tr><td>Litres per tonne of fresh seaweed</td><td className="num">{fmt(b.litresPerTonne)} L</td><td /></tr>
                  </tbody>
                </table>
                {!values.evaporator && values.targetSolids / 100 > b.madeSolids + 0.001 && (
                  <p className="fx-warn">
                    You asked for {values.targetSolids}% but without an evaporator the extract comes out at {fmt(b.madeSolids * 100, 1)}%. Use less water,
                    more KOH or fit the evaporator.
                  </p>
                )}
                <p className="fx-muted">
                  Organic check: fresh seaweed to KOH is {Number.isFinite(b.freshToKoh) ? `${fmt(b.freshToKoh)} to 1` : 'no KOH used'}
                  {Number.isFinite(b.seaweedToKoh) && `, dry matter to KOH ${fmt(b.seaweedToKoh, 1)} to 1`}. US organic rules treat an extract as potassium
                  fortified below 3.2 to 1 <Src ids={[3]} />.
                </p>
              </article>

              <article className="fx-card">
                <h3>Batch timing</h3>
                <Gantt b={b} v={values} />
                <p className="fx-muted">
                  {cold ? (
                    <>
                      Each IBC steeps for {fmt(values.holdH / 24, 0)} days on its own. On each brew day you lift the bags, drain, fill drums and refill
                      all {values.reactors} IBCs, so the shed makes {fmt(model.batchesPerYear)} batches a year with nobody there between brew days apart from the daily stir.
                    </>
                  ) : (
                    <>
                      One reactor cycle takes {fmt(b.cycleH, 1)} hours. With {values.reactors} reactor{values.reactors > 1 ? 's' : ''} and {values.hoursPerDay} running
                      hours the plant does {model.batchesPerDay} batch{model.batchesPerDay === 1 ? '' : 'es'} a day. Holding can carry on unattended after the last
                      person leaves, so a 12 hour day fits more than one cycle.
                    </>
                  )}
                </p>
              </article>

              <details className="fx-card fx-more">
<summary><h3>A year at these settings</h3><span className="fx-more-hint">{fmt(model.year.litres)} L, {fmt(model.year.seaweedT)} t of seaweed</span></summary>
                <table className="table fx-table">
                  <tbody>
                    <tr><td>Batches</td><td className="num">{fmt(model.batchesPerYear)}</td></tr>
                    <tr><td>Fresh seaweed bought</td><td className="num">{fmt(model.year.seaweedT)} t</td></tr>
                    <tr><td>Product capacity</td><td className="num">{fmt(model.year.litres)} L</td></tr>
                    <tr><td>Pitch seasons that covers (100 L each)</td><td className="num">{fmt(model.year.litres / 100)}</td></tr>
                    <tr><td>Potassium hydroxide</td><td className="num">{fmt(model.year.kohKg / 1000, 1)} t</td></tr>
                    <tr><td>Residue cake</td><td className="num">{fmt(model.year.cakeT)} t</td></tr>
                    <tr><td>Water used</td><td className="num">{fmt(model.year.waterM3)} m³</td></tr>
                    <tr><td>Heat</td><td className="num">{cold ? 'None, cold steep' : `${fmt(model.year.heatKWh / 1000)} MWh`}</td></tr>
                    <tr><td>Electricity</td><td className="num">{fmt(model.year.elecKWh / 1000)} MWh</td></tr>
                  </tbody>
                </table>
                {tooBig && (
                  <p className="fx-note">
                    At these settings the plant can make {fmt(model.year.litres / values.salesTarget, 1)} times your sales target. You only need to run about {fmt(days)} days a
                    year, or you can sell the spare capacity as farm, horticulture or own label product.
                  </p>
                )}
              </details>
            </>
          )}

          {tab === 'machines' && (
            <article className="fx-card">
              <h3>Machine list</h3>
              <p className="fx-muted">One machine for each stage, sized to the settings. Open a stage for example makes and how much hands on work it needs; get three quotes for each.</p>
              <div className="fx-machlist">
                {STAGES.map((s) => (
                  <details key={s.id} className="fx-mach">
                    <summary>
                      <span className="fx-mach-no">{s.no}</span>
                      <span className="fx-mach-main"><strong>{s.short}</strong><small>{s.machine}</small></span>
                      <span className="fx-mach-size">{s.size(b, values)}</span>
                    </summary>
                    <div className="fx-mach-body">
                      {s.makes && <p><strong>Example makes:</strong> {s.makes}</p>}
                      <p><strong>Hands on:</strong> {s.human}</p>
                    </div>
                  </details>
                ))}
                {values.evaporator && values.level <= 3 && (
                  <details className="fx-mach">
                    <summary>
                      <span className="fx-mach-no">+</span>
                      <span className="fx-mach-main"><strong>Evaporator</strong><small>Mechanical vapour recompression or two effect falling film evaporator, under vacuum so the extract boils at 50 to 60 °C.</small></span>
                      <span className="fx-mach-size">{fmt(b.evaporated / Math.max(1, b.decantH))} kg/h of water off</span>
                    </summary>
                    <div className="fx-mach-body">
                      <p><strong>Example makes:</strong> GEA, Alfa Laval, SPX Flow (APV)</p>
                      <p><strong>Hands on:</strong> None</p>
                    </div>
                  </details>
                )}
              </div>
            </article>
          )}

          {tab === 'controls' && (
            <>
              <article className="fx-card">
                <h3>Our pick</h3>
                <p className="fx-pick">{CONTROL_CHOICE.pick}</p>
                <ul className="fx-list">{CONTROL_CHOICE.why.map((w) => <li key={w}>{w}</li>)}</ul>
                <p className="fx-muted"><strong>Second choice:</strong> {CONTROL_CHOICE.alternative}</p>
              </article>
              <details className="fx-card fx-more">
<summary><h3>How it fits together</h3></summary>
                <div className="fx-arch">
                  {CONTROL_CHOICE.architecture.map((tier) => (
                    <div key={tier.tier} className="fx-tier">
                      <h4>{tier.tier}</h4>
                      <ul>{tier.items.map((i) => <li key={i}>{i}</li>)}</ul>
                    </div>
                  ))}
                </div>
              </details>
              <details className="fx-card fx-more">
<summary><h3>Control philosophy</h3></summary>
                <ol className="fx-list">{CONTROL_CHOICE.philosophy.map((p) => <li key={p}>{p}</li>)}</ol>
              </details>
              <details className="fx-card fx-more">
<summary><h3>{values.level === 1 ? 'Readings to record' : 'Sensor and IO list'}</h3><span className="fx-more-hint">{IO_LIST.length} rows</span></summary>
                <div className="fx-card-head">
                  <span className="fx-muted">Filter by stage</span>
                  <Select value={ioFilter} onChange={(e) => setIoFilter(e.target.value)}>
                    <option value="all">All stages</option>
                    {STAGES.map((s) => <option key={s.id} value={s.id}>{s.short}</option>)}
                    <option value="utilities">Utilities</option>
                  </Select>
                </div>
                <p className="fx-muted">
                  {values.level === 1
                    ? 'Nothing to wire at this level: these are the readings to take and write on the batch sheet.'
                    : <>{Object.values(ioCounts).reduce((a, n) => a + n, 0)} signals: {Object.entries(ioCounts).map(([k, n]) => `${n} ${k}`).join(', ')}. Allow 20% spare IO. </>}
                  {view.ioSummary && <> {view.ioSummary}</>} <Est />
                </p>
                <table className="table fx-table">
                  <thead><tr><th>Tag</th><th>What it measures or drives</th><th>Type</th><th>Instrument</th></tr></thead>
                  <tbody>
                    {ioRows.map((r) => (
                      <tr key={`${r[0]}-${r[1]}`}><td className="fx-mono">{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}

          {tab === 'shed' && (
            <>
              <article className="fx-card">
                <h3>Shed: {SHED.length} m × {SHED.width} m = {fmt(floorM2)} m², {SHED.eaves} m to the eaves</h3>
                {levelInfo && <p className="fx-muted">Level {levelInfo.level}, {levelInfo.name}: {levelInfo.place}</p>}
                <FactoryShed values={values} selected={selected} onSelect={(id) => { setSelected(id); setTab('flow'); }} shed={SHED} stages={STAGES} />
              </article>
              <details className="fx-card fx-more">
<summary><h3>Why this layout and floor areas</h3></summary>
                <ul className="fx-list">{SHED.why.map((w) => <li key={w}>{w}</li>)}</ul>
                <h4>Floor areas</h4>
                <table className="table fx-table">
                  <tbody>
                    {SHED.zones.map((z) => <tr key={z.id}><td>{z.name}</td><td className="num">{fmt(z.w * z.h)} m²</td></tr>)}
                  </tbody>
                </table>
                <h4>Yard</h4>
                <ul className="fx-list">{SHED.yard.map((y) => <li key={y}>{y}</li>)}</ul>
                <p className="fx-muted">Site needed: {SHED.site || 'about 0.4 ha (1 acre) including yard and parking.'} <Est /></p>
              </details>
            </>
          )}

          {tab === 'utilities' && (
            <>
              <article className="fx-card">
                <h3>Utilities</h3>
                <dl className="fx-dl">
                  {UTILITIES.map((u) => (
                    <div key={u.name}><dt>{u.name} <Est /></dt><dd>{u.detail(model, values)}</dd></div>
                  ))}
                </dl>
              </article>
              <details className="fx-card fx-more">
<summary><h3>Electrical loads for one batch</h3></summary>
                <table className="table fx-table">
                  <thead><tr><th>Machine</th><th className="num">kW</th><th className="num">Hours</th><th className="num">kWh</th></tr></thead>
                  <tbody>
                    {model.loads.map((l) => (
                      <tr key={l.name}><td>{l.name}</td><td className="num">{fmt(l.kW, 1)}</td><td className="num">{fmt(l.h, 1)}</td><td className="num">{fmt(l.kW * l.h)}</td></tr>
                    ))}
                    {b.evapKWhE > 0 && <tr><td>Evaporator (MVR)</td><td className="num">45</td><td /><td className="num">{fmt(b.evapKWhE)}</td></tr>}
                    <tr className="fx-total"><td>Total a batch</td><td className="num">{fmt(model.connectedKW)}</td><td /><td className="num">{fmt(b.elecKWhBatch)}</td></tr>
                  </tbody>
                </table>
              </details>
              <article className="fx-card">
                <h3>Staffing</h3>
                <table className="table fx-table">
                  <thead><tr><th>Role</th><th className="num">FTE</th><th>Does</th></tr></thead>
                  <tbody>{STAFF.map((s) => <tr key={s.role}><td>{s.role}</td><td className="num">{s.fte || ''}</td><td>{s.does}</td></tr>)}</tbody>
                </table>
                <p className="fx-muted">
                  For comparison OGT runs about 100 t a week with 28 staff <Src ids={[4]} /> and Arramara employs 20 <Src ids={[9]} />, both with drying lines and more hand
                  work. Our first plant runs a fraction of that volume with heavy automation, so 2 to 3 paid people is realistic. <Est />
                </p>
              </article>
            </>
          )}

          {tab === 'money' && (
            <>
              <details className="fx-card fx-more">
<summary><h3>Build cost: {euro(capex.total[0])} to {euro(capex.total[1])} <Est /></h3><span className="fx-more-hint">every item, low and high</span></summary>
                <div className="fx-card-head">
                  <label className="fx-inline">
                    <input type="checkbox" checked={usedDecanter} onChange={(e) => setUsedDecanter(e.target.checked)} disabled={values.separation !== 'decanter'} />
                    Good used decanter
                  </label>
                </div>
                <table className="table fx-table">
                  <thead><tr><th>Item</th><th className="num">Low</th><th className="num">High</th></tr></thead>
                  <tbody>
                    {capexGroups.map((g) => (
                      <GroupRows key={g} group={g} lines={capex.lines.filter((l) => l.group === g)} />
                    ))}
                    <tr className="fx-group-row"><td colSpan={3}>Overheads</td></tr>
                    <tr><td>Design, project management and commissioning</td><td className="num">{euro(capex.engineering[0])}</td><td className="num">{euro(capex.engineering[1])}</td></tr>
                    <tr><td>Contingency 15%</td><td className="num">{euro(capex.contingency[0])}</td><td className="num">{euro(capex.contingency[1])}</td></tr>
                    <tr className="fx-total"><td>Total</td><td className="num">{euro(capex.total[0])}</td><td className="num">{euro(capex.total[1])}</td></tr>
                  </tbody>
                </table>
                <p className="fx-muted">
                  New equipment prices in euro ex VAT for a leased shed, scaled to the reactor size. Grants worth checking: Údarás na Gaeltachta capital grants,
                  Enterprise Ireland, BIM Blue Growth (seaweed) and the SEAI Support Scheme for Renewable Heat if you pick wood chip. For scale, Acadian put an
                  initial €2 million into Arramara <Src ids={[9]} />.
                </p>
              </details>
              <article className="fx-card">
                <h3>A year of running at {fmt(cash.sold)} L sold <Est /></h3>
                <div className="fx-two">
                  <div>
                    <Slider name="salesTarget" values={values} set={set} format={(v) => `${fmt(v)} L`} />
                    <Slider name="realisedPct" values={values} set={set} format={(v) => `${v}%`} />
                    <Slider name="ibcPrice" values={values} set={set} format={(v) => `€${fmt(v, 2)}`} />
                    <Slider name="seaweedPrice" values={values} set={set} format={(v) => `€${v}`} />
                    <Slider name="staff" values={values} set={set} format={(v) => fmt(v, 1)} />
                    <Slider name="mixIbc" values={values} set={set} format={(v) => `${v}%`} />
                    <Slider name="mix20" values={values} set={set} format={(v) => `${v}%`} />
                  </div>
                  <table className="table fx-table">
                    <tbody>
                      <tr><td>Revenue</td><td className="num">{euro(cash.revenue)}</td></tr>
                      <tr><td className="fx-muted">List price mix ex VAT</td><td className="num fx-muted">€{fmt(cash.listPerLitre, 2)} a litre</td></tr>
                      {cash.lines.map((l) => <tr key={l.name}><td>{l.name}</td><td className="num">{euro(-l.value)}</td></tr>)}
                      <tr className="fx-total"><td>Left before tax and loan repayments</td><td className="num">{euro(cash.margin)}</td></tr>
                      <tr><td>Cost a litre</td><td className="num">€{fmt(cash.costPerLitre, 2)}</td></tr>
                      <tr><td>Simple payback on mid build cost</td><td className="num">{cash.paybackYears ? `${fmt(cash.paybackYears, 1)} years` : 'Not at this volume'}</td></tr>
                      <tr><td className="fx-muted">Packs</td><td className="num fx-muted">{fmt(cash.units.ibc)} IBC, {fmt(cash.units.d20)} × 20 L, {fmt(cash.units.d5)} × 5 L</td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="fx-muted">
                  Prices for 5 L and 20 L come from the site (€69 and €249 inc VAT). Seaweed at €110 a wet tonne <Src ids={[10]} />. Fixed costs (staff, rent,
                  maintenance) dominate at low volume, so cost a litre falls fast as sales grow. Not included: marketing, sales staff, freight to customers and loan interest.
                </p>
              </article>
            </>
          )}

          {tab === 'residue' && (
            <>
              <article className="fx-card">
                <h3>Where the leftover seaweed goes</h3>
                <p>
                  Each batch leaves about <strong>{fmt(b.cake)} kg</strong> of damp cake, about <strong>{fmt(model.year.cakeT)} t</strong> a year at these settings. It is
                  roughly {fmt(SEPARATIONS[values.separation].cakeDM * 100)}% solids: seaweed fibre, cellulose, insoluble alginate and minerals.
                </p>
              </article>
              <p className="fx-note">{view.residueNote}</p>
              <div className="fx-residue">
                {RESIDUE.filter((r) => view.residueBest.includes(r.name)).map((r) => <ResidueCard key={r.name} r={r} best />)}
              </div>
              <details className="fx-card fx-more">
                <summary><h3>Other options</h3><span className="fx-more-hint">{RESIDUE.length - view.residueBest.length} more ways to use the residue</span></summary>
                <div className="fx-residue">
                  {RESIDUE.filter((r) => !view.residueBest.includes(r.name)).map((r) => <ResidueCard key={r.name} r={r} />)}
                </div>
              </details>
            </>
          )}

          {tab === 'sources' && (
            <>
              <article className="fx-card">
                <h3>Rules to meet</h3>
                <ul className="fx-list">{COMPLIANCE.map((c) => <li key={c}>{c}</li>)}</ul>
              </article>
              <details className="fx-card fx-more">
<summary><h3>Sources</h3><span className="fx-more-hint">{SOURCES.length} papers, patents and plant reports</span></summary>
                <ol className="fx-sources">
                  {SOURCES.map((s) => (
                    <li key={s.id} id={`src-${s.id}`}>
                      <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
                      <p>{s.used}</p>
                    </li>
                  ))}
                </ol>
                <p className="fx-muted">
                  Everything else is marked as an estimate. Before ordering, run trial batches (a 300 L stirred tank like the OGT trial <Src ids={[5]} /> is enough) to set
                  the real yield, solids and viscosity, then get supplier quotes against those numbers.
                </p>
              </details>
            </>
          )}
        </div>

      </div>
    </div>
  );
}

function ResidueCard({ r, best }) {
  return (
    <article className={`fx-card${best ? ' fx-best' : ''}`}>
      <div className="fx-card-head"><h3>{r.name}</h3><span className="fx-fit">{best ? 'Best fit at this level' : r.fit}</span></div>
      <p>{r.how}</p>
      <p><strong>Good:</strong> {r.good}</p>
      <p><strong>Watch:</strong> {r.watch}</p>
      {r.src === 'estimate' && <Est />}
    </article>
  );
}

// The ladder from IBC brewing to a €500m group
function GrowthLevels({ level, setLevel, onLoad }) {
  const g = GROWTH.find((x) => x.level === level);
  const revenue = (x) => x.capacityL * x.price;
  const maxLog = Math.log10(revenue(GROWTH[GROWTH.length - 1]));
  const minLog = Math.log10(revenue(GROWTH[0])) - 0.6;
  return (
    <>
      <article className="fx-card">
        <h3>Six levels, from a brewing bag to €500 million <Est /></h3>
        <p className="fx-muted">
          Each step is about three to six times the one before. Bars show the revenue each level can support when it runs full, on a log scale, so every
          level is visible. Click a level to see what it takes.
        </p>
        <div className="gl-ladder">
          {GROWTH.map((x) => {
            const h = ((Math.log10(revenue(x)) - minLog) / (maxLog - minLog)) * 100;
            return (
              <button key={x.level} className={`gl-step${x.level === level ? ' on' : ''}`} onClick={() => setLevel(x.level)}>
                <span className="gl-rev">{euro(revenue(x))}</span>
                <span className="gl-bar" style={{ height: `${Math.max(8, h)}%` }}><b>{x.level}</b></span>
                <span className="gl-name">{x.name}</span>
              </button>
            );
          })}
        </div>
      </article>

      <article className="fx-card gl-detail">
        <div className="fx-stage-head">
          <span className="fx-stage-no">{g.level}</span>
          <div>
            <h3>Level {g.level}: {g.name}</h3>
            <p className="fx-muted">{g.tagline}</p>
          </div>
          <Src ids={g.sources} />
        </div>
        <div className="gl-facts">
          <div><span>Revenue at full output</span><strong>{euro(revenue(g))}</strong><small>{fmt(g.capacityL)} L at about €{fmt(g.price, 2)} a litre</small></div>
          <div><span>Seaweed a year</span><strong>{fmt(g.seaweedT)} t</strong><small>fresh Ascophyllum</small></div>
          <div><span>Build cost</span><strong>{euro(g.capex[0])} to {euro(g.capex[1])}</strong><small>kit and fit out</small></div>
          <div><span>People</span><strong className="gl-small">{g.staff}</strong></div>
        </div>
        <details className="fx-more fx-more-inline">
          <summary><h4>What it takes</h4><span className="fx-more-hint">where, kit, recipe, automation, when to move up and risks</span></summary>
        <div className="fx-stage-grid">
          <div>
            <h4>Where</h4>
            <p>{g.place}</p>
            <h4>Kit</h4>
            <ul>{g.kit.map((k) => <li key={k}>{k}</li>)}</ul>
          </div>
          <div>
            <h4>Recipe</h4>
            <p>{g.recipe}</p>
            <h4>Automation</h4>
            <p>{g.automation}</p>
            <h4>A batch</h4>
            <p>{g.batch}</p>
            <h4>When to move up</h4>
            <p>{g.moveUp}</p>
            <h4>Watch out for</h4>
            <p>{g.risks}</p>
          </div>
        </div>
        </details>
        <button className="btn btn-small" onClick={() => onLoad(`l${g.level}`)}>Load level {g.level} into the factory model</button>
      </article>

      <Ramp level={level} setLevel={setLevel} />

      <details className="fx-card fx-more">
<summary><h3>All levels side by side</h3></summary>
        <table className="table fx-table">
          <thead>
            <tr><th>Level</th><th className="num">Litres a year</th><th className="num">Batches a week</th><th className="num">Seaweed</th><th className="num">Build cost</th><th className="num">Revenue at full output</th><th>People</th></tr>
          </thead>
          <tbody>
            {GROWTH.map((x) => (
              <tr key={x.level} className={x.level === level ? 'gl-row-on' : ''} onClick={() => setLevel(x.level)}>
                <td><strong>{x.level}. {x.name}</strong></td>
                <td className="num">{fmt(x.capacityL)}</td>
                <td className="num">{fmt(x.batchesPerWeek, x.batchesPerWeek < 10 ? 1 : 0)}</td>
                <td className="num">{fmt(x.seaweedT)} t</td>
                <td className="num">{euro(x.capex[0])} to {euro(x.capex[1])}</td>
                <td className="num">{euro(revenue(x))}</td>
                <td>{x.staff}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="fx-muted">
          Revenue is what each level could bring in if everything it makes is sold; real sales usually lag capacity, which is why you only move up once
          orders are there. The whole Irish Ascophyllum cut is about 16,000 to 25,000 wet tonnes a year <Src ids={[21]} />, so from level 5 on seaweed supply, not
          machines, sets the pace.
        </p>
      </details>
    </>
  );
}

function GroupRows({ group, lines }) {
  return (
    <>
      <tr className="fx-group-row"><td colSpan={3}>{group}</td></tr>
      {lines.map((l) => (
        <tr key={l.name}>
          <td>{l.name}</td>
          <td className="num">{euro(l.low)}</td>
          <td className="num">{euro(l.high)}</td>
        </tr>
      ))}
    </>
  );
}

// A realistic ramp up: litres sold each year, the level that makes them, batches a week and when to build
function Ramp({ level, setLevel }) {
  // Years 1 to 5 take their revenue from the five year plan, so both tabs show the same numbers
  const rows = useMemo(() => {
    const five = fiveYears();
    return planRows().map((r) => (five[r.year - 1] ? { ...r, revenue: five[r.year - 1].revenue } : r));
  }, []);
  const [year, setYear] = useState(1);
  const season = useMemo(() => seasonRows(year), [year]);
  const seasonLevel = PLAN_NOTES.levelFor(rows.find((r) => r.year === year).litres);
  const maxLog = Math.log10(rows[rows.length - 1].litres);
  const minLog = Math.log10(rows[0].litres) - 0.3;
  const total = season.reduce((a, r) => ({ sold: a.sold + r.sold, batches: a.batches + r.batches }), { sold: 0, batches: 0 });
  return (
    <>
      <details className="fx-card fx-more">
        <summary><h3>A realistic ramp up, year by year <Est /></h3><span className="fx-more-hint">from {fmt(rows[0].litres)} L in year 1 to {fmt(rows[rows.length - 1].litres)} L in year {rows[rows.length - 1].year}</span></summary>
        <p className="fx-muted">
          A new turf product sells slowly at first: trials in year one, word of mouth, then distributors and export. Each year uses the smallest level that
          can make that volume at no more than {fmt(PLAN_NOTES.full * 100)}% of its capacity, and the next level is built over the winter before it is needed.
          Revenue for years 1 to 5 comes from the Yearly objectives tab; after that it uses about {fmt(PLAN_NOTES.realised * 100)}% of the list price, after discounts and distributor margin. Click a row to see that level.
        </p>
        <table className="table fx-table gl-ramp">
          <thead>
            <tr><th>Year</th><th className="num">Litres sold</th><th>Made at</th><th className="num">Batches a week</th><th className="num">How full</th><th className="num">Revenue</th><th>Who buys</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.year} className={r.level === level ? 'gl-row-on' : ''} onClick={() => setLevel(r.level)}>
                <td><strong>{r.year}</strong></td>
                <td className="num">
                  {fmt(r.litres)}
                  <span className="gl-rampbar"><i style={{ width: `${((Math.log10(r.litres) - minLog) / (maxLog - minLog)) * 100}%` }} /></span>
                </td>
                <td>Level {r.level}, {r.levelName}{r.build && <small className="gl-build">Build level {r.build.level} this winter</small>}</td>
                <td className="num">{fmt(r.batchesWeek, r.batchesWeek < 10 ? 1 : 0)}</td>
                <td className="num">{fmt(r.fullPct)}%</td>
                <td className="num">{euro(r.revenue)}</td>
                <td className="gl-who">{r.who}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="fx-muted">
          Batches a week are averaged over the production weeks of each level. Level 1 and 2 batches are an IBC or a vat; from level 4 on they are spread over
          several reactors and, at level 6, over five plants. Year 20 reaches about {euro(rows[rows.length - 1].revenue)} at our realised price; the €500m on the
          ladder is level 6 running full at list price.
        </p>
      </details>

      <details className="fx-card fx-more">
<summary><h3>Month by month, years 1 to 5 <Est /></h3><span className="fx-more-hint">turf season sales and batches</span></summary>
        <div className="gl-season-head">
          <label className="fx-select gl-year">
            <span>Year</span>
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {rows.filter((r) => r.year <= 5).map((r) => <option key={r.year} value={r.year}>Year {r.year}: {fmt(r.litres)} L, level {r.level}</option>)}
            </Select>
          </label>
        </div>
        <p className="fx-muted">
          Turf sales run March to October, with the peak in April and May. You brew a month ahead so stock is ready{year === 1 ? ', and year one starts with three test batches in January and February for lab tests and trial plots' : ''}.
          Each batch at level {seasonLevel.level} makes about {fmt(seasonLevel.litresPerBatch)} L.
        </p>
        <table className="table fx-table">
          <thead>
            <tr><th>Month</th><th className="num">Litres sold</th><th className="num">Batches brewed</th><th className="num">Batches a week</th><th className="num">Litres made</th></tr>
          </thead>
          <tbody>
            {season.map((r) => (
              <tr key={r.month}>
                <td>{r.month}</td>
                <td className="num">{r.sold ? fmt(r.sold) : '..'}</td>
                <td className="num">{r.batches ? `${fmt(r.batches)}${r.trial ? ` (${r.trial} test)` : ''}` : '..'}</td>
                <td className="num">{r.batches ? fmt(r.perWeek, 1) : '..'}</td>
                <td className="num">{r.made ? fmt(r.made) : '..'}</td>
              </tr>
            ))}
            <tr className="fx-total">
              <td>Year {year}</td>
              <td className="num">{fmt(total.sold)}</td>
              <td className="num">{fmt(total.batches)}</td>
              <td className="num">{fmt(total.batches / 52, 1)} on average</td>
              <td className="num" />
            </tr>
          </tbody>
        </table>
        <p className="fx-muted">Brewing whole batches leaves a little stock over each month, which covers late orders and the next spring.</p>
      </details>
    </>
  );
}

// Bar chart of one reactor cycle
function Gantt({ b, v }) {
  const parts = [
    { name: 'Load and cut', h: b.fillH, cls: 'g1' },
    ...(v.heatSource === 'none' ? [] : [{ name: 'Heat', h: b.heatH, cls: 'g2' }]),
    { name: v.heatSource === 'none' ? 'Cold steep' : 'Hold', h: v.holdH, cls: 'g3' },
    { name: 'Separate', h: b.decantH, cls: 'g4' },
    { name: 'CIP', h: b.cipH, cls: 'g5' }
  ];
  const total = parts.reduce((s, p) => s + p.h, 0);
  return (
    <div className="fx-gantt">
      <div className="fx-gantt-bar">
        {parts.map((p) => (
          <span key={p.name} className={p.cls} style={{ width: `${(p.h / total) * 100}%` }} title={`${p.name}: ${fmt(p.h, 1)} h`}>
            {p.h / total > 0.09 ? `${p.name} ${fmt(p.h, 1)} h` : ''}
          </span>
        ))}
      </div>
      <div className="fx-gantt-key">
        {parts.map((p) => <span key={p.name}><i className={p.cls} />{p.name} {fmt(p.h, 1)} h</span>)}
      </div>
    </div>
  );
}
