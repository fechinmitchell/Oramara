// oramara/frontend/src/components/PricingPlans.jsx
// The pricing section: pick your ground, then compare pay as you go, monthly and paying the season up front.
// Every number comes from config/products.js and config/brand.js, so changing a drum price updates it all.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PRICING, TECH } from '../config/brand.js';
import {
  MONTHLY_DISCOUNT,
  PACKS,
  PLANS,
  SEASON_MONTHS,
  UPFRONT_DISCOUNT,
  planPrices,
  priceLabel
} from '../config/products.js';

const euro = (n) => `€${Math.round(n).toLocaleString('en-IE')}`;
const pct = (n) => `${Math.round(n * 100)}%`;

export default function PricingPlans() {
  const [planId, setPlanId] = useState(PLANS[0].id);
  const plan = PLANS.find((p) => p.id === planId);
  const prices = planPrices(plan);
  const drums = prices?.drums.map((d) => `${d.count} x ${d.pack.name}${d.count > 1 ? 's' : ''}`).join(' and ');

  return (
    <div className="plans">
      <div className="plan-picker" role="tablist" aria-label="Your ground">
        {PLANS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={p.id === planId}
            className={p.id === planId ? 'on' : ''}
            onClick={() => setPlanId(p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p className="plan-detail">
        {plan.detail}: about {plan.litres} litres a season. <Link to="/dose-guide">Work out your own ground</Link>
      </p>

      <div className="grid-3 plan-cards">
        <div className="card price">
          <h3>Pay as you go</h3>
          <p className="amount">{prices ? euro(prices.season) : 'Price to follow'}</p>
          <p className="muted">for the season, bought as you need it</p>
          <ul>
            {drums && <li>{drums}</li>}
            <li>{PACKS.map((p) => `${p.name} ${priceLabel(p)}`).join(', ')}</li>
            <li>No commitment</li>
            <li>Add {TECH.name} for {euro(PRICING.fieldFalcon)} a year</li>
          </ul>
        </div>

        <div className="card price">
          <h3>Monthly</h3>
          <p className="amount">{prices ? euro(prices.monthly) : 'Price to follow'}</p>
          <p className="muted">a month, March to October</p>
          <ul>
            <li>{pct(MONTHLY_DISCOUNT)} off the drum price</li>
            <li>The right amount delivered each month, {SEASON_MONTHS} deliveries</li>
            <li>Pause or cancel any time</li>
            <li>Add {TECH.name} for {euro(PRICING.fieldFalcon)} a year</li>
          </ul>
        </div>

        <div className="card price featured">
          <span className="badge">Best value</span>
          <h3>Season up front</h3>
          <p className="amount">{prices ? euro(prices.upfront) : 'Price to follow'}</p>
          <p className="muted">once, for the whole season</p>
          <ul>
            <li>{pct(UPFRONT_DISCOUNT)} off the drum price</li>
            {prices && <li>You save {euro(prices.season - prices.upfront)} on the product</li>}
            <li>{TECH.name} included free for the year, worth {euro(PRICING.fieldFalcon)}</li>
            <li>Delivered when you want it through the season</li>
          </ul>
        </div>
      </div>

      <div className="card plan-ff">
        <div>
          <h3>{TECH.name} on its own</h3>
          <p className="muted">
            Twelve months of satellite turf health maps for your ground, problem areas and a care plan. Your first
            report is free.
          </p>
        </div>
        <p className="amount">
          {euro(PRICING.fieldFalcon)}
          <small> a year</small>
        </p>
      </div>
      <p className="plan-note">
        Prices include VAT. Bigger grounds, councils and contractors can buy by the 1,000 L IBC tank.{' '}
        <Link to="/contact">Ask us for a quote</Link>.
      </p>
    </div>
  );
}
