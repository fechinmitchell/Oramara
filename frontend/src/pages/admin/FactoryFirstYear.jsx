// oramara/frontend/src/pages/admin/FactoryFirstYear.jsx
// First year plan for the Factory page: the year's objectives, a month by month table of brewing,
// seaweed, packing, samples, sales and stock, then the jobs for each month. Numbers come from
// config/firstYear.js, which uses the level 1 plant model and the shop drum prices.
import { useMemo, useState } from 'react';
import { euro, fmt } from '../../config/factory.js';
import { firstYear } from '../../config/firstYear.js';

// "36 × 5 L, 21 × 20 L", leaving out a size with none
const drums = (n5, n20) => [n5 ? `${n5} × 5 L` : '', n20 ? `${n20} × 20 L` : ''].filter(Boolean).join(', ');

function Est() {
  return <span className="fx-est">Estimate</span>;
}

export default function FactoryFirstYear() {
  const plan = useMemo(() => firstYear(), []);
  const { rows, totals: t } = plan;
  const [open, setOpen] = useState(0);
  const lastBrew = [...rows].reverse().find((r) => r.batches > 0);

  return (
    <>
      <article className="fx-card">
        <h3>Year one: what we need to do <Est /></h3>
        <p className="fx-muted">
          Level 1, cold steeped in two IBCs in a farm shed. Each batch uses about {fmt(plan.seaweedPerBatch * 1000)} kg of fresh seaweed and makes about{' '}
          {fmt(plan.perBatch)} L. Drums sell at the shop prices of €{plan.price5} for 5 L and €{plan.price20} for 20 L including VAT.
        </p>
        <div className="fy-kpis">
          <div className="fx-kpi"><span>Batches brewed</span><strong>{fmt(t.batches)}</strong><small>2 test batches in January, the last in {lastBrew.month}</small></div>
          <div className="fx-kpi"><span>Seaweed to buy</span><strong>{fmt(t.seaweedT, 1)} t</strong><small>fresh Ascophyllum, about {euro(t.seaweedT * 110)}</small></div>
          <div className="fx-kpi"><span>Litres to sell</span><strong>{fmt(t.soldL)} L</strong><small>{fmt(t.sold5)} × 5 L and {fmt(t.sold20)} × 20 L</small></div>
          <div className="fx-kpi"><span>Sales</span><strong>{euro(t.revenueEx)}</strong><small>ex VAT ({euro(t.revenueInc)} inc VAT) at full price</small></div>
          <div className="fx-kpi"><span>Seaweed, KOH and drums</span><strong>{euro(t.costs)}</strong><small>the shed, your time and insurance not included</small></div>
          <div className="fx-kpi"><span>Free samples</span><strong>{fmt(t.give5 + t.give20)} drums</strong><small>{fmt(t.give5)} × 5 L and {fmt(t.give20)} × 20 L for trials</small></div>
        </div>
        <h4>Objectives for the year</h4>
        <ol className="fy-goals">
          <li><strong>Prove it works.</strong> Two test batches in January, lab results by mid February and trial strips on 3 pitches with FieldFalcon scans before and after.</li>
          <li><strong>Sell {fmt(t.soldL)} L</strong> to about 40 clubs and a few golf courses, mostly in Galway and Mayo, between March and October.</li>
          <li><strong>Brew only what sells.</strong> {fmt(t.batches)} batches from about {fmt(t.seaweedT, 1)} t of seaweed, bought a month at a time from a licensed harvester.</li>
          <li><strong>Keep a record of every batch</strong> (seaweed docket, weights, KOH, daily pH, solids and lab results) for the CE mark file.</li>
          <li><strong>Pre sell year two</strong> (15,000 L) before December with a season up front offer.</li>
        </ol>
      </article>

      <article className="fx-card">
        <h3>Month by month <Est /></h3>
        <p className="fx-muted">
          You brew a month ahead so drums are ready before they sell, and hold about 100 L spare. Each batch is packed into 20 L and 5 L drums to match what
          sells; January is packed heavy on 5 L because most of it goes out as samples. 12 L of every batch is kept for the lab and a retained sample.
          Click a month for its jobs.
        </p>
        <div className="fy-scroll">
          <table className="table fx-table fy-table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="num">Batches</th>
                <th className="num">Seaweed</th>
                <th>Packed into</th>
                <th>Free samples</th>
                <th>Sold</th>
                <th className="num">Sales inc VAT</th>
                <th className="num">Stock left</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.month} className={open === i ? 'gl-row-on' : ''} onClick={() => setOpen(i)}>
                  <td><strong>{r.month}</strong></td>
                  <td className="num">{r.batches || '..'}</td>
                  <td className="num">{r.batches ? `${fmt(r.seaweedT * 1000)} kg` : '..'}</td>
                  <td>{r.p5 + r.p20 ? drums(r.p5, r.p20) : '..'}</td>
                  <td>{r.give5 + r.give20 ? drums(r.give5, r.give20) : '..'}</td>
                  <td>{r.soldL ? <>{fmt(r.soldL)} L<small className="fy-sub">{drums(r.sold5, r.sold20)}</small></> : '..'}</td>
                  <td className="num">{r.revenueInc ? euro(r.revenueInc) : '..'}</td>
                  <td className="num">{fmt(r.stock)} L<small className="fy-sub">{r.stock5} × 5 L, {r.stock20} × 20 L</small></td>
                </tr>
              ))}
              <tr className="fx-total">
                <td>Year one</td>
                <td className="num">{fmt(t.batches)}</td>
                <td className="num">{fmt(t.seaweedT, 1)} t</td>
                <td>{drums(rows.reduce((a, r) => a + r.p5, 0), rows.reduce((a, r) => a + r.p20, 0))}</td>
                <td>{drums(t.give5, t.give20)}</td>
                <td>{fmt(t.soldL)} L<small className="fy-sub">{drums(t.sold5, t.sold20)}</small></td>
                <td className="num">{euro(t.revenueInc)}</td>
                <td className="num" />
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <article className="fx-card">
        <h3>Jobs for each month</h3>
        <div className="fy-months">
          {rows.map((r, i) => (
            <button key={r.month} className={`fy-month${open === i ? ' on' : ''}`} onClick={() => setOpen(i)}>
              <span className="fy-month-head">
                <strong>{r.month}</strong>
                <small>
                  {r.batches ? `Brew ${r.batches}, buy ${fmt(r.seaweedT * 1000)} kg seaweed` : 'No brewing'}
                  {r.soldL ? `. Sell ${fmt(r.soldL)} L` : ''}
                </small>
              </span>
              <span className="fy-objective">{r.objective}</span>
              {open === i && (
                <ul>{r.jobs.map((j) => <li key={j}>{j}</li>)}</ul>
              )}
            </button>
          ))}
        </div>
      </article>
    </>
  );
}
