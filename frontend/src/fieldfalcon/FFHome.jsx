// oramara/frontend/src/fieldfalcon/FFHome.jsx
// The FieldFalcon home page: what it is, a real map, the free and paid plans and a link back to Oramara.
// "Start free" opens the free report popup for now. It moves to the sign up page once that page is built.
import { useEffect, useState } from 'react';
import FFHeader from './FFHeader.jsx';
import FFFooter from './FFFooter.jsx';
import BeforeAfter from '../components/BeforeAfter.jsx';
import FreeReportModal from '../components/FreeReportModal.jsx';
import { CLIFDEN_REPORT } from '../config/clifdenReport.js';
import { FF, FF_FAQ, FF_FEATURES, FF_PLANS, FF_SPORTS, FF_STEPS } from '../config/fieldfalcon.js';
import { SITE_URLS } from '../config/site.js';
import '../pages/pitches.css';
import './ff.css';

export default function FFHome() {
  const report = CLIFDEN_REPORT;

  // The free report popup. A link with ?report=… (from the queue message) opens it at that request.
  const [modal, setModal] = useState({ open: false, token: null });
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('report');
    if (token && /^[A-Za-z0-9_-]{20,64}$/.test(token)) setModal({ open: true, token });
  }, []);
  const start = (e) => {
    e?.preventDefault();
    setModal({ open: true, token: null });
  };

  return (
    <div className="ff">
      <FFHeader onStart={start} />

      <section className="ff-hero">
        <div className="container ff-hero-grid">
          <div className="ff-hero-copy">
            <p className="ff-kicker">Satellite turf health for clubs and courses</p>
            <h1>
              Know your turf <span>from above.</span>
            </h1>
            <p className="ff-lead">
              A free health map of your pitch or golf course with the weak spots marked and simple actions for your
              grounds team. No visit and nothing to install.
            </p>
            <div className="ff-hero-cta" id="start">
              <a href="#start" onClick={start} className="ff-btn ff-btn-turf ff-btn-big">Start free</a>
              <a href="#example" className="ff-btn ff-btn-outline ff-btn-big">See a real map</a>
            </div>
            <ul className="ff-ticks">
              <li>Free for one pitch or course</li>
              <li>No card needed</li>
              <li>First map in about a minute</li>
            </ul>
          </div>

          <div className="ff-hero-demo" id="example">
            <div className="ff-window">
              <div className="ff-window-bar">
                <i />
                <i />
                <i />
                <span>{report.club} · {report.pitch}</span>
              </div>
              <div className="pitch-ba ff-ba" style={{ '--ba-ratio': `${report.width} / ${report.height}` }}>
                <BeforeAfter before={report.photo} after={report.healthMap} beforeLabel="Photo" afterLabel="Health map" />
              </div>
              <div className="ff-window-stats">
                <div>
                  <span className="ff-stat-label">Health score</span>
                  <strong className="ff-stat-big">
                    {report.score}
                    <small>/100</small>
                  </strong>
                </div>
                <div className="ff-stat-bars">
                  <div className="bar">
                    <span style={{ width: `${report.healthy}%` }} />
                    <span style={{ width: `${report.moderate}%` }} />
                    <span style={{ width: `${report.stressed}%` }} />
                  </div>
                  <p>
                    {report.areaM2.toLocaleString()} m² measured · {report.zones.length} zones to check
                  </p>
                </div>
              </div>
            </div>
            <p className="ff-demo-note">
              Real map of {report.club}, {report.place}. Drag to compare. Photo taken {report.photoDate}.
            </p>
          </div>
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
          <h2>Three steps to a healthier surface</h2>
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
          <h2>Everything your grounds team needs to see</h2>
          <p className="ff-section-lead">
            Start with the free map. Move to Pro when you want to track the turf all season.
          </p>
          <div className="ff-features">
            {FF_FEATURES.map((f) => (
              <div key={f.title} className="ff-card ff-feature">
                <h3>
                  {f.title}
                  {f.pro && <span className="ff-pro-tag">Pro</span>}
                </h3>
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

      <section className="ff-section" id="pricing">
        <div className="container">
          <p className="ff-eyebrow">Pricing</p>
          <h2>Free to start. Pay when it earns its keep.</h2>
          <p className="ff-section-lead">Prices in euro. Cancel any time.</p>
          <div className="ff-plans">
            {FF_PLANS.map((p) => (
              <div key={p.id} className={`ff-card ff-plan ${p.featured ? 'ff-plan-featured' : ''}`}>
                {p.featured && <span className="ff-plan-badge">Most popular</span>}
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
                  <a href="#start" onClick={start} className={`ff-btn ${p.featured ? 'ff-btn-turf' : 'ff-btn-ghost'}`}>
                    {p.cta}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="ff-section ff-section-alt">
        <div className="container">
          <div className="ff-oramara">
            <div>
              <p className="ff-eyebrow ff-eyebrow-gold">From the makers of Oramara</p>
              <h2>Found a weak spot? Help it recover.</h2>
              <p>
                FieldFalcon shows you where the turf is struggling. Oramara Turf Biostimulant is pure Irish seaweed from
                the wild Atlantic coast, used by clubs and courses to help tired turf recover. Your FieldFalcon map tells
                you how much your pitch needs.
              </p>
            </div>
            <a href={SITE_URLS.oramara} className="ff-btn ff-btn-gold ff-btn-big">Visit Oramara</a>
          </div>
        </div>
      </section>

      <section className="ff-section" id="faq">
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

      <section className="ff-final">
        <div className="container ff-final-inner">
          <h2>See your turf from above today.</h2>
          <p>Free for one pitch or course. Your first map is ready in about a minute.</p>
          <a href="#start" onClick={start} className="ff-btn ff-btn-turf ff-btn-big">Start free</a>
        </div>
      </section>

      <FFFooter />

      <FreeReportModal
        open={modal.open}
        resumeToken={modal.token}
        type="gaa"
        onClose={() => setModal({ open: false, token: null })}
      />
    </div>
  );
}
