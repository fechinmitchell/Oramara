// oramara/frontend/src/fieldfalcon/FFHome.jsx
// The FieldFalcon home page: a live map of a real pitch to play with, what the free map gives a club, a link back to Oramara,
// questions and, near the end for clubs that want more, the plans.
// "Start free" opens the app: anyone can draw their pitch there, and it asks for a free account only at Analyse.
import FFHeader from './FFHeader.jsx';
import FFFooter from './FFFooter.jsx';
import FFMapHero from './FFMapHero.jsx';
import { CLIFDEN_REPORT } from '../config/clifdenReport.js';
import { FF, FF_FAQ, FF_FEATURES, FF_PLANS, FF_SPORTS, FF_STEPS } from '../config/fieldfalcon.js';
import { SITE_URLS, ffPath } from '../config/site.js';
import '../pages/pitches.css';
import './ff.css';

export default function FFHome() {
  const report = CLIFDEN_REPORT;

  return (
    <div className="ff">
      <FFHeader />

      <section className="ff-hero">
        <div className="container ff-hero-top">
          <div className="ff-hero-copy">
            <p className="ff-kicker">Satellite turf health for clubs and courses</p>
            <h1>
              Know your turf <span>from above.</span>
            </h1>
          </div>
          <div className="ff-hero-side">
            <p className="ff-lead">
              See where your pitch is wearing, what to do about it this week and how much rain fell. Try it on a real
              pitch below, then draw your own for free.
            </p>
            <div className="ff-hero-cta" id="start">
              <a href={ffPath('/app')} className="ff-btn ff-btn-turf ff-btn-big">Start free</a>
              <a href="#how" className="ff-btn ff-btn-outline ff-btn-big">How it works</a>
            </div>
          </div>
        </div>

        <div className="container ff-hero-map" id="example">
          <FFMapHero />
        </div>

        <div className="container ff-sports">
          <span>Built for</span>
          {FF_SPORTS.map((s) => (
            <strong key={s}>{s}</strong>
          ))}
        </div>
      </section>

      <section className="ff-section" id="how">
        <div className="container">
          <p className="ff-eyebrow">How it works</p>
          <h2>From the map to the jobs list</h2>
          <div className="ff-steps">
            {FF_STEPS.map((s, i) => (
              <div key={s.title} className="ff-card ff-step">
                <span className="ff-step-num">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ff-section ff-section-alt" id="features">
        <div className="container">
          <p className="ff-eyebrow">Features</p>
          <h2>What your free map shows</h2>
          <div className="ff-features">
            {FF_FEATURES.map((f) => (
              <div key={f.title} className="ff-card ff-feature">
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>

          <div className="ff-zones">
            <h3>What the map found at {report.club}</h3>
            <div className="ff-zone-list">
              {report.zones.map((z) => (
                <div key={z.letter} className="ff-card ff-zone">
                  <span className="ff-zone-letter">{z.letter}</span>
                  <div>
                    <h4>{z.label}</h4>
                    <p className="ff-muted">{z.likely}</p>
                    <p>
                      <strong>Action:</strong> {z.action}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="ff-section">
        <div className="container">
          <div className="ff-oramara">
            <div>
              <p className="ff-eyebrow ff-eyebrow-gold">From the makers of Oramara</p>
              <h2>Found a weak spot? Help it recover.</h2>
              <p>
                FieldFalcon shows you where the turf is struggling. Oramara Seaweed Biostimulant is pure Irish seaweed from
                the wild Atlantic coast, used by clubs and courses to help tired turf recover. Your FieldFalcon map tells
                you how much your pitch needs.
              </p>
            </div>
            <a href={SITE_URLS.oramara} className="ff-btn ff-btn-gold ff-btn-big">Visit Oramara</a>
          </div>
        </div>
      </section>

      <section className="ff-section ff-section-alt" id="faq">
        <div className="container ff-narrow">
          <p className="ff-eyebrow">Questions</p>
          <h2>Good to know</h2>
          {FF_FAQ.map((f) => (
            <details key={f.q} className="ff-faq">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="ff-section" id="pricing">
        <div className="container">
          <p className="ff-eyebrow">Plans</p>
          <h2>When you mind more than one pitch</h2>
          <p className="ff-section-lead">
            Free covers one pitch. Pro adds every month of the year, more pitches, alerts and printable reports for the
            committee. Prices in euro, cancel any time.
          </p>
          <div className="ff-plans">
            {FF_PLANS.map((p) => (
              <div key={p.id} className="ff-card ff-plan">
                <h3>{p.name}</h3>
                <p className="ff-plan-price">
                  €{p.price}
                  <span> {p.per}</span>
                </p>
                <p className="ff-muted">{p.blurb}</p>
                <ul>
                  {p.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                {p.id === 'club' ? (
                  <a href={`mailto:${FF.email}?subject=FieldFalcon%20Club%20and%20Course%20plan`} className="ff-btn ff-btn-ghost">
                    {p.cta}
                  </a>
                ) : (
                  <a href={ffPath('/app')} className="ff-btn ff-btn-ghost">
                    {p.cta}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ff-final">
        <div className="container ff-final-inner">
          <h2>See your turf from above today.</h2>
          <p>Free for one pitch or course. Your first map is ready in about a minute.</p>
          <a href={ffPath('/app')} className="ff-btn ff-btn-turf ff-btn-big">Start free</a>
        </div>
      </section>

      <FFFooter />

    </div>
  );
}
