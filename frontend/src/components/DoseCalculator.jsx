// oramara/frontend/src/components/DoseCalculator.jsx
// The dose guide. It works the way groundsmen and greenkeepers set up a sprayer:
// pick the area, the rate and the sprayer, check the tank size and water volume, then read off what goes in each tank.
import { useState } from 'react';
import {
  RATES,
  SPRAYERS,
  USES,
  areaPerTank,
  doseFor,
  drumsCost,
  drumsFor,
  formatArea,
  formatVolume,
  mixForTank
} from '../config/products.js';

const EXTRA_AREAS = [
  { id: 'green', name: 'Golf', detail: 'One green', areaHa: 0.05 },
  { id: 'goalmouths', name: 'Goalmouths', detail: 'Both ends of one pitch', areaHa: 0.06 }
];
const AREAS = [...USES, ...EXTRA_AREAS];

const toNumber = (v, min = 0) => Math.max(min, Number(v) || 0);

export default function DoseCalculator() {
  const [areaId, setAreaId] = useState('gaa');
  const [customM2, setCustomM2] = useState(5000);
  const [rateId, setRateId] = useState('maintenance');
  const [sprayerId, setSprayerId] = useState('atv');
  const start = SPRAYERS.find((s) => s.id === 'atv');
  const [tank, setTank] = useState(start.tankLitres);
  const [water, setWater] = useState(start.waterPerHectare);

  const pickSprayer = (id) => {
    setSprayerId(id);
    const s = SPRAYERS.find((x) => x.id === id);
    if (s) {
      setTank(s.tankLitres);
      setWater(s.waterPerHectare);
    }
  };

  const area = AREAS.find((a) => a.id === areaId);
  const areaHa = area ? area.areaHa : toNumber(customM2) / 10000;
  const rate = RATES.find((r) => r.id === rateId);
  const tankLitres = toNumber(tank, 1);
  const waterPerHa = toNumber(water, 1);

  const perTank = mixForTank(tankLitres, rate.litresPerHectare, waterPerHa);
  const tankArea = areaPerTank(tankLitres, waterPerHa);
  const dose = doseFor({ areaHa, litresPerHectare: rate.litresPerHectare, waterPerHectare: waterPerHa });

  // Full tanks, plus a part tank for whatever is left
  const fullTanks = Math.floor(dose.waterLitres / tankLitres);
  const lastWater = Math.round(dose.waterLitres - fullTanks * tankLitres);
  const lastMix = mixForTank(lastWater, rate.litresPerHectare, waterPerHa);
  const per100 = mixForTank(100, rate.litresPerHectare, waterPerHa);
  const drums = drumsFor(dose.litres);

  return (
    <div className="card calc">
      <div className="calc-inputs">
        <label>
          1. What are you spraying?
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
            {AREAS.map((a) => (
              <option key={a.id} value={a.id}>{a.name}: {a.detail} (about {formatArea(Math.round(a.areaHa * 10000))})</option>
            ))}
            <option value="custom">Something else (enter the area)</option>
          </select>
        </label>
        {areaId === 'custom' && (
          <label>
            Area in m²
            <input type="number" min="10" step="10" value={customM2} onChange={(e) => setCustomM2(e.target.value)} />
          </label>
        )}

        <fieldset className="calc-rates">
          <legend>2. Rate</legend>
          {RATES.map((r) => (
            <label key={r.id} className={`calc-rate ${rateId === r.id ? 'on' : ''}`}>
              <input type="radio" name="rate" value={r.id} checked={rateId === r.id} onChange={() => setRateId(r.id)} />
              <strong>{r.name}: {r.litresPerHectare} L per hectare</strong>
              <span>{r.when}</span>
            </label>
          ))}
        </fieldset>

        <label>
          3. Your sprayer
          <select value={sprayerId} onChange={(e) => pickSprayer(e.target.value)}>
            {SPRAYERS.map((s) => (
              <option key={s.id} value={s.id}>{s.name}: {s.use}</option>
            ))}
            <option value="custom">Other sprayer</option>
          </select>
        </label>
        <div className="calc-pair">
          <label>
            Tank size (L)
            <input type="number" min="1" step="1" value={tank} onChange={(e) => { setTank(e.target.value); setSprayerId('custom'); }} />
          </label>
          <label>
            Water per hectare (L)
            <input type="number" min="50" step="10" value={water} onChange={(e) => { setWater(e.target.value); setSprayerId('custom'); }} />
          </label>
        </div>
        <p className="calc-hint">
          Water per hectare is what your sprayer puts out when calibrated. Boom and ATV sprayers usually run at 200 to 400 L.
          A knapsack at a steady walk is about 400 L, or 1 L for every 25 m².
        </p>
      </div>

      <div className="calc-result">
        <p className="calc-label">Add to each full tank</p>
        <span className="calc-number">{formatVolume(perTank)}</span>
        <span className="calc-unit">of Oramara per {tankLitres.toLocaleString()} L tank</span>
        <p className="calc-sub">One tank covers about {formatArea(tankArea)}</p>

        <ul className="calc-list">
          <li>
            <span>Tanks for this area</span>
            {fullTanks === 0 && `Part of one tank: ${lastWater.toLocaleString()} L of water with ${formatVolume(lastMix)} of Oramara`}
            {fullTanks > 0 && `${fullTanks.toLocaleString()} full ${fullTanks === 1 ? 'tank' : 'tanks'}`}
            {fullTanks > 0 && lastWater > 0 && `, then a last tank of ${lastWater.toLocaleString()} L of water with ${formatVolume(lastMix)} of Oramara`}
          </li>
          <li>
            <span>Oramara in total</span>
            {dose.litres.toLocaleString()} L in {dose.waterLitres.toLocaleString()} L of water
          </li>
          <li>
            <span>Mix strength</span>
            {formatVolume(per100)} per 100 L of water ({formatVolume(per100 * 10)} per 1,000 L)
          </li>
          <li>
            <span>Drums</span>
            {drums.map((d) => `${d.count} x ${d.pack.name}${d.count > 1 ? 's' : ''}`).join(' and ')}
            {drumsCost(drums) != null && ` (€${drumsCost(drums).toLocaleString()})`}
          </li>
        </ul>
      </div>
    </div>
  );
}
