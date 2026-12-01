// oramara/frontend/src/components/DoseCalculator.jsx
import { useState } from 'react';
import { SPRAYERS, USES, areaPerTank, doseFor, formatArea, formatVolume, mixForTank } from '../config/products.js';

export default function DoseCalculator() {
  const [useId, setUseId] = useState('gaa');
  const [customM2, setCustomM2] = useState(5000);
  const [sprayerId, setSprayerId] = useState('knapsack');
  const [customTank, setCustomTank] = useState(200);

  const use = USES.find((u) => u.id === useId);
  const areaHa = use ? use.areaHa : Math.max(0, Number(customM2) || 0) / 10000;
  const dose = doseFor({ areaHa });

  const sprayer = SPRAYERS.find((s) => s.id === sprayerId);
  const tankLitres = sprayer ? sprayer.tankLitres : Math.max(1, Number(customTank) || 0);
  const perTank = mixForTank(tankLitres);
  const tanks = Math.max(1, Math.ceil(dose.waterLitres / tankLitres));

  return (
    <div className="card calc">
      <div className="calc-inputs">
        <label>
          What are you spraying?
          <select value={useId} onChange={(e) => setUseId(e.target.value)}>
            {USES.map((u) => (
              <option key={u.id} value={u.id}>{u.name}: {u.detail}</option>
            ))}
            <option value="custom">Something else (enter area)</option>
          </select>
        </label>
        {useId === 'custom' && (
          <label>
            Area in m²
            <input type="number" min="10" step="10" value={customM2} onChange={(e) => setCustomM2(e.target.value)} />
          </label>
        )}
        <label>
          Sprayer
          <select value={sprayerId} onChange={(e) => setSprayerId(e.target.value)}>
            {SPRAYERS.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.tankLitres} L tank)</option>
            ))}
            <option value="custom">Other tank size</option>
          </select>
        </label>
        {sprayerId === 'custom' && (
          <label>
            Tank size in litres
            <input type="number" min="1" step="1" value={customTank} onChange={(e) => setCustomTank(e.target.value)} />
          </label>
        )}
        <p className="calc-tank">
          Add <strong>{formatVolume(perTank)}</strong> of Oramara to each {tankLitres.toLocaleString()} L tank.
          One tank covers about {formatArea(areaPerTank(tankLitres))}.
        </p>
      </div>
      <div className="calc-result">
        <span className="calc-number">{dose.litres.toLocaleString()}</span>
        <span className="calc-unit">litres of Oramara</span>
        <p>
          in about <strong>{dose.waterLitres.toLocaleString()} L</strong> of water.
          That is {tanks.toLocaleString()} {tanks === 1 ? 'tank' : 'tanks'} for one full spray.
        </p>
      </div>
    </div>
  );
}
