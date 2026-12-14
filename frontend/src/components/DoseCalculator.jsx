// oramara/frontend/src/components/DoseCalculator.jsx
// The dose guide. Pick a venue, tick the areas you spray, set each one's size and sprayer,
// and every number updates as you go: what goes in each tank, tanks, litres, drums and cost per spray and per season.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  RATES,
  SPRAYERS,
  VENUES,
  drumsCost,
  drumsFor,
  IBC_FROM_LITRES,
  formatArea,
  formatVolume,
  mixForTank
} from '../config/products.js';
import './dose.css';
import Select from './Select.jsx';

const num = (v, min = 0) => Math.max(min, Number(v) || 0);
const round1 = (n) => Math.round(n * 10) / 10;

function zonesFor(venue) {
  return venue.zones.map((z) => ({ ...z }));
}

function sprayerDefaults() {
  return Object.fromEntries(SPRAYERS.map((s) => [s.id, { tank: s.tankLitres, water: s.waterPerHectare }]));
}

// Counts smoothly to a new value so people can see each number change
function useTween(value, ms = 350) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let frame;
    const step = (t) => {
      const k = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = a + (value - a) * eased;
      setShown(v);
      from.current = v;
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

function Live({ value, decimals = 0, prefix = '', suffix = '' }) {
  const v = useTween(value);
  const text = v.toLocaleString('en-IE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return <span className="dt-live">{prefix}{text}{suffix}</span>;
}

// Works out one area: water, product, tanks and what goes in each
function planZone(zone, rate, setup) {
  const areaHa = num(zone.areaM2) / 10000;
  const tank = num(setup.tank, 1);
  const water = num(setup.water, 1);
  const waterLitres = areaHa * water;
  const litres = areaHa * rate.litresPerHectare;
  const fullTanks = Math.floor(waterLitres / tank + 1e-9);
  const lastWater = Math.round(waterLitres - fullTanks * tank);
  return {
    areaHa,
    tank,
    water,
    waterLitres,
    litres,
    perTank: mixForTank(tank, rate.litresPerHectare, water),
    fullTanks,
    lastWater,
    lastMix: mixForTank(lastWater, rate.litresPerHectare, water),
    loads: fullTanks + (lastWater > 0 ? 1 : 0)
  };
}

function tanksText(p) {
  if (p.fullTanks === 0) return `Part tank: ${p.lastWater.toLocaleString()} L of water and ${formatVolume(p.lastMix)}`;
  const full = `${p.fullTanks.toLocaleString()} full ${p.fullTanks === 1 ? 'tank' : 'tanks'}`;
  return p.lastWater > 0 ? `${full}, then ${p.lastWater.toLocaleString()} L of water and ${formatVolume(p.lastMix)}` : full;
}

export default function DoseCalculator() {
  const [venueId, setVenueId] = useState('gaa');
  const venue = VENUES.find((v) => v.id === venueId);
  const [zones, setZones] = useState(() => zonesFor(venue));
  const [rateId, setRateId] = useState('maintenance');
  const [sprays, setSprays] = useState(venue.sprays);
  const [setups, setSetups] = useState(sprayerDefaults);

  const pickVenue = (id) => {
    const v = VENUES.find((x) => x.id === id);
    setVenueId(id);
    setZones(zonesFor(v));
    setSprays(v.sprays);
  };
  const changeZone = (id, patch) => setZones((zs) => zs.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  const changeSetup = (id, patch) => setSetups((s) => ({ ...s, [id]: { ...s[id], ...patch } }));

  const rate = RATES.find((r) => r.id === rateId);

  const plans = useMemo(
    () => zones.map((z) => ({ zone: z, plan: planZone(z, rate, setups[z.sprayer]) })),
    [zones, rate, setups]
  );
  const active = plans.filter((p) => p.zone.on);
  const total = active.reduce(
    (t, { plan }) => ({
      litres: t.litres + plan.litres,
      water: t.water + plan.waterLitres,
      loads: t.loads + plan.loads,
      areaHa: t.areaHa + plan.areaHa
    }),
    { litres: 0, water: 0, loads: 0, areaHa: 0 }
  );
  const sprayLitres = round1(total.litres);
  const sprayDrums = drumsFor(Math.ceil(sprayLitres * 10) / 10);
  const sprayCost = drumsCost(sprayDrums);
  const pricePerLitre = sprayDrums.length && sprayCost != null ? sprayCost / sprayDrums.reduce((n, d) => n + d.count * d.pack.litres, 0) : null;

  const seasonSprays = num(sprays, 1);
  const seasonLitres = round1(total.litres * seasonSprays);
  const seasonDrums = drumsFor(seasonLitres);
  const seasonCost = drumsCost(seasonDrums);

  const usedSprayers = [...new Set(active.map((p) => p.zone.sprayer))];

  return (
    <div className="dose-tool">
      <div className="dt-venues" role="tablist" aria-label="Venue">
        {VENUES.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={venueId === v.id}
            className={venueId === v.id ? 'on' : undefined}
            onClick={() => pickVenue(v.id)}
          >
            {v.name}
          </button>
        ))}
      </div>

      <div className="dt-grid">
        <div className="dt-main">
          <div className="dt-step">
            <h3>Areas you spray</h3>
            <p className="dt-hint">Tick each area, change the size to match your ground and pick the sprayer you use on it.</p>
          </div>

          <ul className="dt-zones">
            {plans.map(({ zone, plan }) => (
              <li key={`${venueId}-${zone.id}`} className={`dt-zone ${zone.on ? 'on' : ''}`}>
                <label className="dt-zone-head">
                  <input type="checkbox" checked={zone.on} onChange={(e) => changeZone(zone.id, { on: e.target.checked })} />
                  <span>
                    <strong>{zone.name}</strong>
                    <small>{zone.note}</small>
                  </span>
                </label>
                <div className="dt-zone-fields">
                  <label>
                    Area in m²
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={zone.areaM2}
                      onChange={(e) => changeZone(zone.id, { areaM2: e.target.value, on: true })}
                    />
                  </label>
                  <label>
                    Sprayer
                    <Select value={zone.sprayer} onChange={(e) => changeZone(zone.id, { sprayer: e.target.value, on: true })}>
                      {SPRAYERS.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </Select>
                  </label>
                </div>
                {zone.on && (
                  <div className="dt-zone-result">
                    <div>
                      <span>Each {plan.tank.toLocaleString()} L tank</span>
                      <strong><Live value={plan.perTank >= 1000 ? plan.perTank / 1000 : plan.perTank} decimals={plan.perTank >= 1000 ? 1 : 0} suffix={plan.perTank >= 1000 ? ' L' : ' ml'} /></strong>
                    </div>
                    <div>
                      <span>Oramara</span>
                      <strong><Live value={plan.litres} decimals={1} suffix=" L" /></strong>
                    </div>
                    <div>
                      <span>Water</span>
                      <strong><Live value={plan.waterLitres} suffix=" L" /></strong>
                    </div>
                    <p>{formatArea(Math.round(plan.areaHa * 10000))}. {tanksText(plan)}.</p>
                  </div>
                )}
              </li>
            ))}
          </ul>

          <div className="dt-options">
            <fieldset className="dt-rates">
              <legend>Rate</legend>
              {RATES.map((r) => (
                <label key={r.id} className={rateId === r.id ? 'on' : undefined}>
                  <input type="radio" name="dt-rate" checked={rateId === r.id} onChange={() => setRateId(r.id)} />
                  <strong>{r.name}: {r.litresPerHectare} L per hectare</strong>
                  <small>{r.when}</small>
                </label>
              ))}
            </fieldset>
            <div className="dt-sprays">
              <span className="dt-legend">Sprays a season</span>
              <div className="dt-stepper">
                <button type="button" aria-label="Fewer sprays" onClick={() => setSprays(Math.max(1, seasonSprays - 1))}>−</button>
                <input type="number" min="1" max="30" value={sprays} onChange={(e) => setSprays(e.target.value)} aria-label="Sprays a season" />
                <button type="button" aria-label="More sprays" onClick={() => setSprays(Math.min(30, seasonSprays + 1))}>+</button>
              </div>
              <small>Every 3 to 4 weeks from March to October is about 8.</small>
            </div>
          </div>

          <details className="dt-setup">
            <summary>Your sprayers: tank size and water per hectare</summary>
            <p className="dt-hint">
              Water per hectare is what the sprayer puts out when calibrated. Boom and ATV sprayers usually run at 200 to 400 L,
              greens sprayers at 250 to 400 L. A backpack sprayer at a steady walk is about 400 L, or 1 L for every 25 m².
            </p>
            <div className="dt-setup-grid">
              {SPRAYERS.map((s) => (
                <div key={s.id} className={usedSprayers.includes(s.id) ? 'used' : undefined}>
                  <strong>{s.name}</strong>
                  <label>
                    Tank (L)
                    <input type="number" min="1" value={setups[s.id].tank} onChange={(e) => changeSetup(s.id, { tank: e.target.value })} />
                  </label>
                  <label>
                    Water per ha (L)
                    <input type="number" min="50" step="10" value={setups[s.id].water} onChange={(e) => changeSetup(s.id, { water: e.target.value })} />
                  </label>
                </div>
              ))}
            </div>
          </details>

          {active.length > 0 && (
            <div className="dt-mobilebar" aria-hidden="true">
              <span><Live value={sprayLitres} decimals={1} suffix=" L" /> a spray</span>
              <span><Live value={total.loads} /> {total.loads === 1 ? 'tank' : 'tanks'}</span>
              {seasonCost != null && <span><Live value={seasonCost} prefix="€" /> a season</span>}
            </div>
          )}
        </div>

        <aside className="dt-summary" aria-live="polite">
          <div className="dt-sticky">
          {active.length === 0 ? (
            <p className="dt-empty">Tick an area to see your dose.</p>
          ) : (
            <>
              <p className="dt-label">One full spray of {formatArea(Math.round(total.areaHa * 10000))}</p>
              <p className="dt-big"><Live value={sprayLitres} decimals={1} /><small> L of Oramara</small></p>
              <dl className="dt-stats">
                <div><dt>Water</dt><dd><Live value={total.water} suffix=" L" /></dd></div>
                <div><dt>Tank loads</dt><dd><Live value={total.loads} /></dd></div>
                {pricePerLitre != null && (
                  <div><dt>Product cost</dt><dd><Live value={sprayLitres * pricePerLitre} prefix="€" /></dd></div>
                )}
              </dl>

              <div className="dt-season">
                <p className="dt-label">Season of {seasonSprays} sprays</p>
                <p className="dt-big dt-big-gold"><Live value={seasonLitres} decimals={seasonLitres < 100 ? 1 : 0} /><small> L of Oramara</small></p>
                <p className="dt-drums">
                  {seasonDrums.map((d) => `${d.count} x ${d.pack.name}${d.count > 1 ? 's' : ''}`).join(' and ')}
                  {seasonCost != null && <strong> <Live value={seasonCost} prefix="€" /></strong>}
                </p>
                {seasonLitres >= IBC_FROM_LITRES ? (
                  <p className="dt-hint">At this volume a 1,000 L IBC tank is the better buy. Ask us for a price.</p>
                ) : (
                  seasonLitres > 200 && <p className="dt-hint">Buying this much? Ask us for a bulk price.</p>
                )}
              </div>

              <div className="dt-mix">
                <p className="dt-label">In each tank</p>
                <ul>
                  {usedSprayers.map((id) => {
                    const s = SPRAYERS.find((x) => x.id === id);
                    const set = setups[id];
                    return (
                      <li key={id}>
                        <span>
                          {s.name}, {num(set.tank, 1).toLocaleString()} L
                          <small>{formatVolume(mixForTank(100, rate.litresPerHectare, num(set.water, 1)))} per 100 L at {num(set.water, 1)} L per hectare</small>
                        </span>
                        <strong>{formatVolume(mixForTank(num(set.tank, 1), rate.litresPerHectare, num(set.water, 1)))}</strong>
                      </li>
                    );
                  })}
                </ul>
                <p className="dt-hint">Fill the tank halfway, add the Oramara, then top up with water.</p>
              </div>
            </>
          )}
          </div>
        </aside>
      </div>
    </div>
  );
}
