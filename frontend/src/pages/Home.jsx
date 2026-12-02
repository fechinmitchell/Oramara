// oramara/frontend/src/pages/Home.jsx
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import EnquiryForm from '../components/EnquiryForm.jsx';
import DoseCalculator from '../components/DoseCalculator.jsx';
import BeforeAfter from '../components/BeforeAfter.jsx';
import Wave from '../components/Wave.jsx';
import { BRAND, PRICING, TECH } from '../config/brand.js';
import {
  BULK_NOTE,
  COMING_LATER_FORMATS,
  COMING_SOON,
  PACKS,
  PRODUCT,
  SPRAYERS,
  USES,
  areaPerPack,
  doseFor,
  formatArea,
  formatVolume,
  mixForTank,
  perLitreLabel,
  priceLabel
} from '../config/products.js';
import { HASH_TO_PATH, HOME_SECTIONS } from '../config/sections.js';
import './home.css';

const WHITE = '#ffffff';
const MIST = '#eef4f3';
const ATLANTIC = '#0b2f33';
const CELTIC = '#0d3429';

const knapsack = SPRAYERS.find((x) => x.id === 'knapsack');

const EASY = [
  { icon: 'drop', title: 'Fill', text: 'Half fill your sprayer with clean water.' },
  {
    icon: 'down',
    title: 'Measure',
    text: `Shake the drum and add Oramara. ${formatVolume(mixForTank(knapsack.tankLitres))} for a ${knapsack.tankLitres} L backpack sprayer, more for bigger tanks.`
  },
  { icon: 'check', title: 'Spray', text: 'Top up with water, mix and spray. It goes straight in with no dissolving.' }
];

const APPLY_TIPS = [
  {
    title: 'Boom, ATV or greens sprayer',
    text: 'The usual way on full pitches and fairways. Calibrate for 200 to 400 L of water per hectare, half fill, add Oramara with the agitator running, then top up.'
  },
  {
    title: 'Backpack sprayer',
    text: 'For goalmouths, worn patches and small grounds. Walk at a steady pace and cover about 25 m² for every litre of water.'
  },
  {
    title: 'With your normal feed',
    text: 'Most groundsmen add seaweed to the tank with their liquid feed or wetting agent. Mix a little of each in a jar first to check they sit well together.'
  },
  {
    title: 'When to spray',
    text: 'Early morning or evening on dry grass, not in hot sun or before heavy rain. Keep people off until it has dried.'
  }
];

// Why it is worth using. Claims stay with what independent trials show: see /research.
const BENEFITS = [
  {
    icon: 'root',
    title: 'Deeper, stronger roots',
    text: 'Seaweed carries natural plant growth hormones that help grass put down roots. Deeper roots hold the surface together and reach water further down.'
  },
  {
    icon: 'sun',
    title: 'Copes with stress',
    text: 'In trials, seaweed treated grass held up better through drought, heat and salt. That matters in a dry summer and on windswept coastal grounds.'
  },
  {
    icon: 'repeat',
    title: 'Bounces back from wear',
    text: 'Used to support worn goalmouths, tees, walkways and busy lawns as they recover from heavy use, alongside your usual renovation work.'
  },
  {
    icon: 'leaf',
    title: 'More from your feed',
    text: 'In an Irish trial at UCD, root mass rose where fertiliser was cut by a third and seaweed was added. Healthy roots make better use of the feed you already apply.'
  }
];

const REASONS = [
  { title: 'Heavy use', text: 'Pitches, tees, parks and lawns take more wear than grass can recover from on its own.' },
  { title: 'Dry summers and cold springs', text: 'Weather swings stress grass right when you need it at its best.' },
  { title: 'Salt and wind', text: 'Grounds near the coast take a battering that inland grass never sees.' },
  { title: 'Less nitrogen', text: 'Fertiliser costs and nitrogen rules mean getting more from every kilo.' }
];

const COMPARE = [
  { label: 'What it does', n: 'Feeds the leaf so grass grows', o: 'Helps roots grow and the plant handle stress' },
  { label: 'Growth', n: 'Quick flush of soft, lush leaf and more mowing', o: 'Steady and even, no growth flush' },
  { label: 'Roots', n: 'Too much pushes leaf at the expense of roots', o: 'Supports deeper, stronger roots' },
  { label: 'Under pressure', n: 'Soft growth wears and stresses more easily', o: 'Helps grass hold up in drought, heat and salt' },
  { label: 'Handling', n: 'Can scorch if overdone and can wash out to water', o: 'Natural Irish seaweed, gentle on grass' },
  { label: 'How to use', n: 'Your main feed through the season', o: 'Alongside your feed, every 2 to 4 weeks' }
];

// Savings and nature. Careful wording: these are things Oramara can help with, not promised results.
const SAVINGS = [
  {
    icon: 'leaf',
    title: 'Can help you use less fertiliser',
    text: 'In the UCD trial, root mass and soil organic matter rose where fertiliser was cut by a third and seaweed was added. Stronger roots make better use of every kilo you spread.'
  },
  {
    icon: 'drop',
    title: 'Fewer rescue treatments',
    text: 'Grass that copes better with drought and heat can mean fewer emergency feeds, less watering and less reseeding after a hard summer or a busy season.'
  },
  {
    icon: 'wave',
    title: 'Better for rivers and soil',
    text: 'Less nitrogen means less washing off into rivers and lakes. Seaweed also carries natural sugars that feed the life in your soil.'
  },
  {
    icon: 'check',
    title: 'Natural and Irish',
    text: 'Made from seaweed, a natural resource that grows back, on the Atlantic coast of Ireland, with a short journey from our coast to your ground.'
  }
];

const FACTS = [
  { icon: 'leaf', title: '100% Irish seaweed', text: 'Harvested on the wild Atlantic coast of Ireland.' },
  { icon: 'drop', title: 'Liquid concentrate', text: 'Mixes straight into water. Nothing to dissolve, nothing to weigh.' },
  { icon: 'scale', title: 'Works in any sprayer', text: 'Backpack, walk behind, ATV or tractor boom sprayer.' }
];

const FAQ = [
  { q: 'What is in it?', a: `${BRAND.product} is a liquid extract of seaweed harvested on the Atlantic coast of Ireland.` },
  { q: 'Is it a fertiliser?', a: `No. ${BRAND.product} is a natural seaweed biostimulant. Use it alongside your normal feeding programme, not instead of it.` },
  {
    q: 'How do I mix it?',
    a: `Half fill the tank with water, shake the drum well, add ${formatVolume(mixForTank(1))} of Oramara for every litre of water in the tank, then top up and mix. The dose guide on this page works it out for your sprayer.`
  },
  { q: 'How often should I use it?', a: 'Every 3 to 4 weeks while grass is growing, usually March to October, plus before big events and after heavy use.' },
  { q: 'How should I store it?', a: PRODUCT.storage },
  { q: 'Is there a powder or tablet version?', a: `Not yet. Oramara is available now as a liquid. ${COMING_LATER_FORMATS.join(' and ').toLowerCase()} versions are coming later.` },
  { q: 'Is it safe around people and pets?', a: 'It is a natural seaweed product. Follow the label and keep people off until the spray has dried.' },
  { q: 'Does it treat disease or pests?', a: 'No. It is a biostimulant that supports growth, colour and recovery. It is not a pesticide.' }
];

function Eyebrow({ irish, english }) {
  return (
    <p className="eyebrow">
      {irish}
      <small>{english}</small>
    </p>
  );
}

function fromPrice() {
  const prices = PACKS.map((p) => p.price).filter((p) => p != null);
  return prices.length ? `€${Math.min(...prices)}` : 'Price to follow';
}

// Scrolls to the section named by the address, like /product or /dose-guide, and moves old /#formats links there
function useSectionScroll() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (location.hash && HASH_TO_PATH[location.hash]) {
      navigate(HASH_TO_PATH[location.hash], { replace: true });
      return;
    }
    const id = HOME_SECTIONS[location.pathname];
    if (!id) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ block: 'start' });
  }, [location.key, location.pathname, location.hash, navigate]);
}

export default function Home() {
  useSectionScroll();
  return (
    <>
      <Header />

      <section className="showcase">
        <div className="container">
          <BeforeAfter
            before="/images/slider/before-2400.jpg"
            after="/images/slider/after-2400.jpg"
            beforeSrcSet="/images/slider/before-1200.jpg 1200w, /images/slider/before-2400.jpg 2400w"
            afterSrcSet="/images/slider/after-1200.jpg 1200w, /images/slider/after-2400.jpg 2400w"
            caption="Our own lawn, summer 2026. Drag the slider to compare before and after."
          />
          <div className="ornament" aria-hidden="true"><span>{BRAND.irish}</span></div>
        </div>
      </section>
      <Wave from={CELTIC} to={WHITE} />

      <section className="intro">
        <div className="container intro-inner">
          <div>
            <Eyebrow irish="Feamainn Éireannach" english="Irish seaweed" />
            <p className="status-pill">{PRODUCT.status}</p>
            <h1>Stronger roots. Tougher turf. From Irish seaweed.</h1>
            <p className="lead">
              {BRAND.product} is a seaweed biostimulant from the Atlantic coast of Ireland. Your feed makes grass grow.
              Oramara helps it root deeper, cope with stress and recover from wear. On pitches, golf courses, parks and
              lawns, that means grass that holds up when it matters.
            </p>
            <div className="intro-actions">
              <Link to="/product" className="btn">See the product</Link>
              <Link to="/contact" className="btn btn-ghost">Get a free sample</Link>
            </div>
          </div>
          <ul className="facts">
            {FACTS.map((f) => (
              <li key={f.title}>
                <Icon name={f.icon} />
                <div>
                  <strong>{f.title}</strong>
                  <span>{f.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Wave from={WHITE} to={MIST} />
      <section id="why" className="section alt">
        <div className="container">
          <Eyebrow irish="Cén fáth" english="Why Oramara" />
          <h2>What it does for your grass</h2>
          <p className="section-lead">
            Seaweed has been used on Irish land for centuries. Modern trials show why: it carries natural growth hormones,
            sugars and trace elements that help grass build roots and stand up to stress.
          </p>
          <div className="grid-4 benefits">
            {BENEFITS.map((b) => (
              <div key={b.title} className="card benefit">
                <Icon name={b.icon} />
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </div>
            ))}
          </div>

          <div className="reasons">
            <h3>Why people use it</h3>
            <ul>
              {REASONS.map((r) => (
                <li key={r.title}>
                  <strong>{r.title}</strong>
                  <span>{r.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="evidence-note">
            Based on independent trials of seaweed extracts on turf. <Link to="/research">Read the research</Link>
          </p>
        </div>
      </section>
      <Wave from={MIST} to={WHITE} flip />

      <section className="section">
        <div className="container">
          <Eyebrow irish="Comparáid" english="Compared" />
          <h2>Oramara and nitrogen do different jobs</h2>
          <p className="section-lead">
            Nitrogen feeds the grass. Oramara helps the grass make the most of it. Most turf managers use both.
          </p>
          <div className="compare" role="table" aria-label="Nitrogen feed compared with Oramara">
            <div className="compare-row compare-head" role="row">
              <span role="columnheader" />
              <span role="columnheader">Nitrogen feed</span>
              <span role="columnheader">{BRAND.name}</span>
            </div>
            {COMPARE.map((c) => (
              <div key={c.label} className="compare-row" role="row">
                <span role="rowheader">{c.label}</span>
                <span role="cell" data-label="Nitrogen feed">{c.n}</span>
                <span role="cell" data-label={BRAND.name} className="compare-o">{c.o}</span>
              </div>
            ))}
          </div>
          <p className="evidence-note">
            {BRAND.product} is not a fertiliser and it does not treat disease or pests. Keep feeding as normal and add
            Oramara to the same tank.
          </p>
        </div>
      </section>

      <Wave from={WHITE} to={MIST} />
      <section id="savings" className="section alt">
        <div className="container">
          <Eyebrow irish="Coigilt agus nádúr" english="Savings and nature" />
          <h2>Spend less. Spray less. Better for nature.</h2>
          <p className="section-lead">
            Healthier grass needs less propping up. Used as part of your programme, Oramara can help you cut back on
            fertiliser and rescue treatments and go easier on the land around you.
          </p>
          <div className="grid-4 benefits">
            {SAVINGS.map((b) => (
              <div key={b.title} className="card benefit">
                <Icon name={b.icon} />
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </div>
            ))}
          </div>
          <p className="evidence-note">
            Savings depend on your ground, weather and programme. Try it on part of your ground first and compare.{' '}
            <Link to="/contact">Get a free sample</Link>
          </p>
        </div>
      </section>
      <Wave from={MIST} to={WHITE} flip />

      <section className="section">
        <div className="container">
          <Eyebrow irish="Éasca" english="Easy" />
          <h2>As easy as it gets</h2>
          <div className="grid-3">
            {EASY.map((s, i) => (
              <div key={s.title} className="card easy">
                <Icon name={s.icon} />
                <h3>{i + 1}. {s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Wave from={WHITE} to={MIST} />
      <section id="formats" className="section alt">
        <div className="container">
          <Eyebrow irish="An Táirge" english="The product" />
          <h2>One liquid. Two drum sizes.</h2>
          <p className="section-lead">
            {PRODUCT.form}, available now. Pick the drum that suits the ground you look after.
          </p>
          <div className="grid-3">
            {PACKS.map((p) => (
              <div key={p.id} className="card format">
                <FormatArt id={p.id} />
                <h3>{p.name}</h3>
                <p className="format-dose">{formatVolume(mixForTank(knapsack.tankLitres))} per {knapsack.tankLitres} L backpack sprayer</p>
                <ul className="spec">
                  <li><span>Form</span>{PRODUCT.form}</li>
                  <li><span>Covers</span>about {formatArea(areaPerPack(p))} per drum</li>
                  <li><span>Best for</span>{p.bestFor}</li>
                </ul>
                <p className="format-price">
                  {priceLabel(p)}
                  {p.price != null && <small>{perLitreLabel(p)}, VAT included</small>}
                </p>
              </div>
            ))}
            <div className="card format soon">
              <FormatArt id="soon" />
              <h3>Coming later</h3>
              <p className="format-dose">{COMING_LATER_FORMATS.join(' and ')}</p>
              <ul className="spec">
                <li><span>Status</span>In development</li>
                <li><span>For now</span>The liquid works in every sprayer, from a backpack sprayer to a tractor boom</li>
              </ul>
              <p className="format-note">{BULK_NOTE}</p>
            </div>
          </div>
        </div>
      </section>
      <Wave from={MIST} to={WHITE} flip />

      <section id="dose" className="section">
        <div className="container">
          <Eyebrow irish="Dáileog" english="Dose" />
          <h2>How much do I need?</h2>
          <p className="section-lead">
            Pick your ground, tick the areas you spray and the sprayer for each. Every number updates as you go: what
            goes in each tank, how many tanks, and what a spray and a full season cost.
          </p>
          <DoseCalculator />
          <div className="apply-tips">
            {APPLY_TIPS.map((t) => (
              <div key={t.title}>
                <h3>{t.title}</h3>
                <p>{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Wave from={WHITE} to={MIST} />
      <section id="uses" className="section alt">
        <div className="container">
          <Eyebrow irish="Úsáidí" english="Uses" />
          <h2>Made for sports turf</h2>
          <p className="section-lead">Every surface already has its dose worked out. One full spray of each:</p>
          <div className="grid-4">
            {USES.map((u) => {
              const d = doseFor({ areaHa: u.areaHa });
              return (
                <div key={u.id} className="card use">
                  <h3>{u.name}</h3>
                  <p className="muted">{u.detail}</p>
                  <p className="use-dose"><strong>{d.litres.toLocaleString()}</strong> litres</p>
                  <p className="muted small">in about {d.waterLitres.toLocaleString()} L of water</p>
                </div>
              );
            })}
          </div>
          <div className="chips">
            <span className="muted">Coming next:</span>
            {COMING_SOON.map((c) => (
              <span key={c} className="chip">{c}</span>
            ))}
          </div>
        </div>
      </section>
      <Wave from={MIST} to={ATLANTIC} flip />

      <section id="story" className="atlantic">
        <Seaweed className="frond frond-left" />
        <Seaweed className="frond frond-right" />
        <div className="container narrow atlantic-inner">
          <p className="atlantic-irish">{BRAND.irish}</p>
          <p className="atlantic-sub">Gold of the sea</p>
          <h2>An old Irish idea, made simple.</h2>
          <p>
            For centuries farmers along the west coast carried seaweed up from the shore in wicker creels to make poor
            ground rich. On the Aran Islands whole fields were built from layers of seaweed and sand on bare rock.
          </p>
          <p>
            {BRAND.product} takes that same Atlantic seaweed and turns it into a liquid you pour straight into your
            sprayer. No hauling, no spreading, just the good of the sea where you need it.
          </p>
        </div>
      </section>
      <Wave from={ATLANTIC} to={WHITE} />

      <section className="section">
        <div className="container report-promo">
          <div>
            <Eyebrow irish="Tuairisc" english="Report" />
            <h2>See the difference from above</h2>
            <p>
              Every customer can get a turf health report: a map of your grass from above showing where it is strong and
              where it is under stress, with a simple plan for each area. A follow up report shows the improvement.
            </p>
            <p className="muted">Your first report is free.</p>
            <Link to="/contact" className="btn btn-ghost">Request a free report</Link>
          </div>
          <ReportIllustration />
        </div>
      </section>

      <Wave from={WHITE} to={MIST} />
      <section id="pricing" className="section alt">
        <div className="container">
          <Eyebrow irish="Praghsanna" english="Pricing" />
          <h2>Buy it your way</h2>
          <div className="grid-3">
            <div className="card price">
              <h3>As you go</h3>
              <p className="amount">{fromPrice()}</p>
              <p className="muted">{PACKS.some((p) => p.price != null) ? 'from, per drum' : 'per drum'}</p>
              <ul>
                <li>{PACKS.map((p) => `${p.name} ${priceLabel(p)}`).join(', ')}</li>
                <li>Dose guide in every pack</li>
                <li>No commitment</li>
              </ul>
            </div>
            <div className="card price featured">
              <span className="badge">Best value</span>
              <h3>Season subscription</h3>
              <p className="amount">€{PRICING.subscriptionFrom}</p>
              <p className="muted">from, per month, March to October</p>
              <ul>
                <li>The right amount delivered each month</li>
                <li>Monthly {TECH.name} reports included</li>
                <li>Pause or cancel any time</li>
              </ul>
            </div>
            <div className="card price">
              <h3>{TECH.name} reports</h3>
              <p className="amount">€{PRICING.reportsTwiceYearly}</p>
              <p className="muted">per year</p>
              <ul>
                <li>Spring and autumn reports</li>
                <li>Problem areas and actions</li>
                <li>First report free</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
      <Wave from={MIST} to={WHITE} flip />

      <section className="section">
        <div className="container narrow">
          <Eyebrow irish="Ceisteanna" english="Questions" />
          <h2>Questions</h2>
          {FAQ.map((f) => (
            <details key={f.q} className="faq">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <Wave from={WHITE} to={MIST} />
      <section id="contact" className="section alt">
        <div className="container narrow">
          <Eyebrow irish="Teagmháil" english="Contact" />
          <h2>Get a free sample or {TECH.name} report</h2>
          <p className="section-lead">Tell us a little about where you would use it and we will be in touch within a few days.</p>
          <EnquiryForm />
        </div>
      </section>
      <Wave from={MIST} to={ATLANTIC} flip />

      <Footer />
    </>
  );
}

function Icon({ name }) {
  const paths = {
    drop: <path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z" />,
    down: <path d="M12 4v13M6 11l6 6 6-6M5 20h14" />,
    check: <path d="M4 12l5 5L20 6" />,
    leaf: <path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7" />,
    scale: <path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" />,
    root: <path d="M4 9h16M12 3v6M12 9v5l-4 4M12 14l4 4M12 14v7M8 18l-2 3M16 18l2 3" />,
    sun: <path d="M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />,
    wave: <path d="M3 9c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 15c3 0 3-2 6-2s3 2 6 2 3-2 6-2" />,
    repeat: <path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5" />
  };
  return (
    <span className="icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {paths[name]}
      </svg>
    </span>
  );
}

function Seaweed({ className }) {
  return (
    <svg className={className} viewBox="0 0 120 400" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <path d="M60 400 C 50 330, 72 290, 58 230 C 46 180, 70 140, 60 80 C 55 50, 62 25, 66 5" />
        <path d="M58 330 C 40 318, 28 300, 22 280" />
        <path d="M60 300 C 80 292, 94 276, 100 255" />
        <path d="M57 250 C 38 240, 26 222, 20 200" />
        <path d="M60 210 C 80 202, 92 186, 98 165" />
        <path d="M60 160 C 42 150, 32 134, 28 115" />
        <path d="M61 120 C 78 112, 88 98, 92 80" />
        <path d="M62 70 C 48 62, 42 50, 40 36" />
      </g>
    </svg>
  );
}

function FormatArt({ id }) {
  if (id === 'soon') {
    return (
      <svg className="format-art" viewBox="0 0 200 110" aria-hidden="true">
        <rect width="200" height="110" rx="10" fill="#e3eeec" />
        <g opacity="0.45">
          <rect x="40" y="24" width="40" height="58" rx="7" fill="#9fb3b0" />
          <rect x="45" y="29" width="30" height="8" rx="3" fill="#fffdf6" opacity="0.55" />
          <ellipse cx="118" cy="62" rx="22" ry="17" fill="#9fb3b0" />
          <ellipse cx="152" cy="68" rx="22" ry="17" fill="#8ca3a0" />
        </g>
      </svg>
    );
  }
  if (id === '20l') {
    return (
      <svg className="format-art" viewBox="0 0 200 110" aria-hidden="true">
        <rect width="200" height="110" rx="10" fill="#e3eeec" />
        <rect x="62" y="20" width="76" height="80" rx="9" fill="#12403f" />
        <rect x="74" y="12" width="22" height="12" rx="3" fill="#b8862b" />
        <path d="M104 20 h22 a6 6 0 0 1 6 6 v6 h-28 z" fill="#0d3429" />
        <rect x="74" y="48" width="52" height="30" rx="4" fill="#cfa24b" />
        <text x="100" y="68" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="13" fontWeight="600" fill="#0d1f22">20 L</text>
      </svg>
    );
  }
  return (
    <svg className="format-art" viewBox="0 0 200 110" aria-hidden="true">
      <rect width="200" height="110" rx="10" fill="#e3eeec" />
      <rect x="74" y="32" width="52" height="66" rx="8" fill="#12403f" />
      <rect x="80" y="24" width="16" height="11" rx="3" fill="#b8862b" />
      <path d="M102 32 h16 a5 5 0 0 1 5 5 v4 h-21 z" fill="#0d3429" />
      <rect x="82" y="54" width="36" height="26" rx="4" fill="#cfa24b" />
      <text x="100" y="72" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="12" fontWeight="600" fill="#0d1f22">5 L</text>
    </svg>
  );
}

function ReportIllustration() {
  return (
    <svg className="report-art" viewBox="0 0 320 220" role="img" aria-label="Example turf health map">
      <defs>
        <radialGradient id="hot" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#d63a30" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#d6aa32" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#d6aa32" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="320" height="220" rx="14" fill="#2f8f4e" />
      <rect x="0" y="0" width="320" height="220" rx="14" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" />
      <line x1="160" y1="0" x2="160" y2="220" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" />
      <ellipse cx="38" cy="110" rx="40" ry="34" fill="url(#hot)" />
      <ellipse cx="282" cy="110" rx="40" ry="34" fill="url(#hot)" />
      <ellipse cx="170" cy="70" rx="40" ry="26" fill="url(#hot)" opacity="0.6" />
      <g transform="translate(200 150)">
        <rect width="104" height="54" rx="10" fill="#fffdf6" />
        <text x="12" y="21" fontFamily="Inter, sans-serif" fontSize="11" fill="#586a6b">Health score</text>
        <text x="12" y="45" fontFamily="Inter, sans-serif" fontSize="22" fontWeight="600" fill="#0d1f22">72</text>
        <text x="44" y="46" fontFamily="Inter, sans-serif" fontSize="11" fill="#586a6b">/ 100</text>
      </g>
    </svg>
  );
}