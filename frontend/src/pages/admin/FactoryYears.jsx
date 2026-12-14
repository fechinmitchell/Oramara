// oramara/frontend/src/pages/admin/FactoryYears.jsx
// Yearly objectives for the Factory page: a five year summary (litres, revenue, costs, profit, kit
// bought and cash), then each year's objectives, cost lines, what to buy when, the month by month plan
// and the jobs. Numbers come from config/yearPlan.js.
import { useMemo, useState } from 'react';
import { euro, fmt } from '../../config/factory.js';
import { PLAN_PRICES, fiveYears } from '../../config/yearPlan.js';

function Est() {
  return <span className="fx-est">Estimate</span>;
}

// "36 × 5 L, 21 × 20 L, 2 IBC", leaving out a size with none
const packs = (n5, n20, nIbc = 0) => [n5 ? `${fmt(n5)} × 5 L` : '', n20 ? `${fmt(n20)} × 20 L` : '', nIbc ? `${nIbc} IBC` : ''].filter(Boolean).join(', ');

export default function FactoryYears() {
  const years = useMemo(() => fiveYears(), []);
  const [pick, setPick] = useState(1);
  const [open, setOpen] = useState(0);
  const y = years[pick - 1];
  const t = y.totals;

  return (
    <>
      <article className="fx-card">
        <h3>Five year plan <Est /></h3>
        <p className="fx-muted">
          Litres sold follow the ramp up on the Growth levels tab. Batch sizes, seaweed, KOH and energy come from the plant model for each level; drum prices
          from the shop (€{PLAN_PRICES.price5} for 5 L and €{PLAN_PRICES.price20} for 20 L inc VAT, IBCs at about €{PLAN_PRICES.ibc} a litre wholesale),
          with bigger season and distributor discounts each year. Profit is before the owners take any pay and before tax. Click a year for the detail.
        </p>
        <div className="fy-scroll">
          <table className="table fx-table fy-table">
            <thead>
              <tr>
                <th>Year</th><th>Level</th><th className="num">Batches</th><th className="num">Seaweed</th><th className="num">Litres sold</th>
                <th className="num">Revenue</th><th className="num">Costs</th><th className="num">Profit</th><th className="num">Kit bought</th><th className="num">Cash at end</th>
              </tr>
            </thead>
            <tbody>
              {years.map((x) => (
                <tr key={x.year} className={x.year === pick ? 'gl-row-on' : ''} onClick={() => { setPick(x.year); setOpen(0); }}>
                  <td><strong>{x.year}</strong></td>
                  <td>{x.level}<small className="fy-sub">{x.level === 1 ? 'IBCs' : 'vat'}</small></td>
                  <td className="num">{fmt(x.totals.batches)}<small className="fy-sub">{fmt(x.totals.batchesWeek, 1)} a week</small></td>
                  <td className="num">{fmt(x.totals.seaweedT, 1)} t</td>
                  <td className="num">{fmt(x.totals.soldL)}</td>
                  <td className="num">{euro(x.revenue)}</td>
                  <td className="num">{euro(x.costs)}</td>
                  <td className="num"><strong>{euro(x.profit)}</strong></td>
                  <td className="num">{euro(x.kit)}</td>
                  <td className="num">{euro(x.cash)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="fy-years">
          {years.map((x) => (
            <button key={x.year} className={`fy-yearbtn${x.year === pick ? ' on' : ''}`} onClick={() => { setPick(x.year); setOpen(0); }}>Year {x.year}</button>
          ))}
        </div>
      </article>

      <article className="fx-card">
        <h3>Year {y.year}: objectives <Est /></h3>
        <p className="fx-muted">
          Level {y.level}, {y.level === 1 ? 'cold steeped in IBCs in a farm shed' : 'a used dairy vat in a rented 200 m² unit'}. Each batch uses about{' '}
          {fmt(y.batch.seaweedT * 1000)} kg of seaweed and makes about {fmt(y.batch.litres)} L. Up to {y.cap} batches a week with the kit you have.
        </p>
        <div className="fy-kpis">
          <div className="fx-kpi"><span>Batches brewed</span><strong>{fmt(t.batches)}</strong><small>about {fmt(t.batchesWeek, 1)} a week over the season</small></div>
          <div className="fx-kpi"><span>Seaweed to buy</span><strong>{fmt(t.seaweedT, 1)} t</strong><small>fresh Ascophyllum, about {euro(t.seaweedT * PLAN_PRICES.seaweed)}</small></div>
          <div className="fx-kpi"><span>Litres sold</span><strong>{fmt(t.soldL)} L</strong><small>{packs(t.sold5, t.sold20, t.soldIbc)}</small></div>
          <div className="fx-kpi"><span>Revenue</span><strong>{euro(y.revenue)}</strong><small>ex VAT, after {fmt(y.discount * 100)}% discounts on drums</small></div>
          <div className="fx-kpi"><span>Costs</span><strong>{euro(y.costs)}</strong><small>everything except the owners' time and tax</small></div>
          <div className="fx-kpi"><span>Profit</span><strong>{euro(y.profit)}</strong><small>then {euro(y.kit)} on kit, cash at year end {euro(y.cash)}</small></div>
        </div>
        <h4>Objectives</h4>
        <ol className="fy-goals">{y.objectives.map((o) => <li key={o}>{o}</li>)}</ol>
        {y.note && <p className="fx-note">{y.note}</p>}

        <details className="fx-more fx-more-inline">
          <summary><h4>Costs and what to buy</h4><span className="fx-more-hint">{y.costLines.length} cost lines, {euro(y.kit)} of kit</span></summary>
        <div className="fx-stage-grid">
          <div>
            <h4>Costs for the year</h4>
            <table className="table fx-table">
              <tbody>
                {y.costLines.map((l) => <tr key={l.name}><td>{l.name}</td><td className="num">{euro(l.value)}</td></tr>)}
                <tr className="fx-total"><td>All costs</td><td className="num">{euro(y.costs)}</td></tr>
                <tr><td>Revenue</td><td className="num">{euro(y.revenue)}</td></tr>
                <tr className="fx-total"><td>Profit before owners' pay and tax</td><td className="num">{euro(y.profit)}</td></tr>
              </tbody>
            </table>
          </div>
          <div>
            <h4>What to buy and when</h4>
            <table className="table fx-table">
              <tbody>
                {y.buys.map((b) => (
                  <tr key={b.what}>
                    <td><strong>{y.rows[b.month].month}</strong><small className="fy-sub fy-wrap">{b.what}</small></td>
                    <td className="num">{euro(b.cost)}</td>
                  </tr>
                ))}
                <tr className="fx-total"><td>Kit this year</td><td className="num">{euro(y.kit)}</td></tr>
              </tbody>
            </table>
            <p className="fx-muted">Plus seaweed, KOH and drums each month as the table below shows.</p>
          </div>
        </div>
        </details>
      </article>

      <details className="fx-card fx-more">
        <summary><h3>Year {y.year}, month by month <Est /></h3><span className="fx-more-hint">batches, seaweed, drums, sales and stock</span></summary>
        <p className="fx-muted">
          Brew a month ahead so stock is ready before it sells, and brew earlier when a month would need more batches than the kit can make. Product is kept
          in bulk and filled into drums as orders come in; {PLAN_PRICES.keepBack} L of every batch is kept for the lab and a retained sample.
          {y.year === 1 ? ' January is the two test batches, filled straight into 100 × 5 L and 35 × 20 L, mostly for free samples.' : ''}
        </p>
        <div className="fy-scroll">
          <table className="table fx-table fy-table">
            <thead>
              <tr>
                <th>Month</th><th className="num">Batches</th><th className="num">Seaweed</th><th>Filled</th><th>Free samples</th><th>Sold</th>
                <th className="num">Revenue</th><th className="num">Stock left</th>
              </tr>
            </thead>
            <tbody>
              {y.rows.map((r, i) => (
                <tr key={r.month} className={open === i ? 'gl-row-on' : ''} onClick={() => setOpen(i)}>
                  <td><strong>{r.month}</strong>{r.buys.length > 0 && <small className="fy-sub fy-buy">Buy kit: {euro(r.buys.reduce((a, b) => a + b.cost, 0))}</small>}</td>
                  <td className="num">{r.batches || '..'}</td>
                  <td className="num">{r.batches ? (r.seaweedT >= 1 ? `${fmt(r.seaweedT, 1)} t` : `${fmt(r.seaweedT * 1000)} kg`) : '..'}</td>
                  <td>{packs(r.f5, r.f20, r.fIbc) || '..'}</td>
                  <td>{packs(r.give5, r.give20) || '..'}</td>
                  <td>{r.soldL ? <>{fmt(r.soldL)} L<small className="fy-sub">{packs(r.sold5, r.sold20, r.soldIbc)}</small></> : '..'}</td>
                  <td className="num">{r.revenue ? euro(r.revenue) : '..'}</td>
                  <td className="num">{fmt(r.stock)} L</td>
                </tr>
              ))}
              <tr className="fx-total">
                <td>Year {y.year}</td>
                <td className="num">{fmt(t.batches)}</td>
                <td className="num">{fmt(t.seaweedT, 1)} t</td>
                <td />
                <td>{t.give ? `${t.give} drums` : ''}</td>
                <td>{fmt(t.soldL)} L</td>
                <td className="num">{euro(y.revenue)}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <article className="fx-card">
        <h3>Jobs for year {y.year}</h3>
        {y.year === 1 ? (
          <div className="fy-months">
            {y.rows.map((r, i) => (
              <button key={r.month} className={`fy-month${open === i ? ' on' : ''}`} onClick={() => setOpen(i)}>
                <span className="fy-month-head">
                  <strong>{r.month}</strong>
                  <small>
                    {r.batches ? `Brew ${r.batches}, buy ${fmt(r.seaweedT * 1000)} kg seaweed` : 'No brewing'}
                    {r.soldL ? `. Sell ${fmt(r.soldL)} L` : ''}
                  </small>
                </span>
                <span className="fy-objective">{r.objective}</span>
                {open === i && <ul>{r.jobs.map((j) => <li key={j}>{j}</li>)}</ul>}
              </button>
            ))}
          </div>
        ) : (
          <table className="table fx-table">
            <tbody>
              {y.seasons.map(([when, what]) => <tr key={when}><td><strong>{when}</strong></td><td>{what}</td></tr>)}
            </tbody>
          </table>
        )}
      </article>
    </>
  );
}
