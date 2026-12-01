// oramara/frontend/src/fieldfalcon/FFAuth.jsx
// FieldFalcon sign up and log in. One page with two modes, so moving between them keeps what was typed.
// Sign up makes a free account straight away and logs the person in. No card and no email check yet.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FFLogo from './FFLogo.jsx';
import { portalApi, portalAuth } from '../pages/portal/portalApi.js';
import { wakeServer } from '../config/apiBase.js';
import { CLIFDEN_REPORT } from '../config/clifdenReport.js';
import { FF } from '../config/fieldfalcon.js';
import './ff.css';
import { loadDraft } from './drawPitch.js';

const SPORTS = [
  { id: 'gaa', label: 'GAA' },
  { id: 'soccer', label: 'Soccer' },
  { id: 'rugby', label: 'Rugby' },
  { id: 'golf', label: 'Golf' },
  { id: 'other', label: 'Other' }
];

export default function FFAuth({ mode = 'signup' }) {
  const nav = useNavigate();
  const signup = mode === 'signup';
  const [form, setForm] = useState({ name: '', email: '', password: '', clubName: '', sport: 'gaa', ff_extra: '' });
  const [error, setError] = useState('');
  const [hasAccount, setHasAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const startedAt = useRef(Date.now());
  const report = CLIFDEN_REPORT;

  useEffect(() => {
    wakeServer(); // the free server sleeps when idle; wake it while they type
    setError('');
    setHasAccount(false);
  }, [mode]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setHasAccount(false);
    try {
      const body = signup
        ? { ...form, fillMs: Date.now() - startedAt.current }
        : { email: form.email, password: form.password };
      const { token } = await portalApi(signup ? '/signup' : '/login', { method: 'POST', body });
      portalAuth.set(token);
      // New accounts go straight on to adding their pitch
      // Someone who drew their pitch before logging in goes straight on to make its map
      nav(signup || loadDraft() ? '/start' : '/portal');
    } catch (err) {
      setError(err.message);
      if (err.data?.code === 'has_account') setHasAccount(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ff ff-auth">
      <div className="ff-auth-form">
        <FFLogo light={false} />
        <form onSubmit={submit} className="ff-auth-card">
          <h1>{signup ? 'Start free' : 'Welcome back'}</h1>
          <p className="ff-muted">
            {signup
              ? 'Make your free account and see your turf from above. No card needed.'
              : 'Log in to see your maps and your care plan.'}
          </p>

          {signup && (
            <label>
              Your name
              <input value={form.name} onChange={set('name')} autoComplete="name" required maxLength={80} autoFocus />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              value={form.email}
              onChange={set('email')}
              autoComplete="email"
              required
              maxLength={160}
              autoFocus={!signup}
            />
          </label>
          <label>
            Password
            <span className="ff-password">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={set('password')}
                autoComplete={signup ? 'new-password' : 'current-password'}
                minLength={signup ? 8 : undefined}
                required
              />
              <button type="button" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
            {signup && <small className="ff-muted">At least 8 characters</small>}
          </label>

          {signup && (
            <>
              <label>
                Club or course name
                <input value={form.clubName} onChange={set('clubName')} placeholder="For example Clifden GAA" required maxLength={120} />
              </label>
              <fieldset className="ff-sport-pick">
                <legend>What do you look after?</legend>
                <div>
                  {SPORTS.map((s) => (
                    <label key={s.id} className={form.sport === s.id ? 'on' : ''}>
                      <input type="radio" name="sport" value={s.id} checked={form.sport === s.id} onChange={set('sport')} />
                      {s.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <input className="hp" tabIndex={-1} autoComplete="off" value={form.ff_extra} onChange={set('ff_extra')} aria-hidden="true" />
            </>
          )}

          {error && (
            <p className="ff-auth-error" role="alert">
              {error} {hasAccount && signup && <Link to="/login">Log in here</Link>}
            </p>
          )}

          <button className="ff-btn ff-btn-dark ff-btn-big" disabled={busy}>
            {busy ? (signup ? 'Making your account...' : 'Logging in...') : signup ? 'Create my free account' : 'Log in'}
          </button>

          {signup ? (
            <p className="ff-auth-switch">
              Already have an account? <Link to="/login">Log in</Link>
            </p>
          ) : (
            <>
              <p className="ff-auth-switch">
                New to {FF.name}? <Link to="/signup">Start free</Link>
              </p>
              <p className="ff-auth-fine">
                Forgot your password? Email <a href={`mailto:${FF.email}`}>{FF.email}</a> and we will send you a link.
              </p>
            </>
          )}
          {signup && (
            <p className="ff-auth-fine">
              By signing up you agree that we can email you about your account. We never share your details.
            </p>
          )}
        </form>
      </div>

      <aside className="ff-auth-side">
        <div className="ff-auth-side-inner">
          <p className="ff-kicker">Free for one pitch or course</p>
          <h2>Your whole surface, scored and mapped.</h2>
          <div className="ff-auth-map">
            <img src={report.healthMap} alt={`Health map of ${report.club}`} />
            <span className="ff-auth-score">
              <small>Health score</small>
              {report.score}
            </span>
          </div>
          <ul className="ff-ticks ff-ticks-stack">
            <li>Health score out of 100</li>
            <li>Colour map of the whole surface</li>
            <li>Weak spots marked with simple actions</li>
            <li>Ready in about a minute</li>
          </ul>
          <p className="ff-auth-side-note">Real map of {report.club}, {report.place}</p>
        </div>
      </aside>
    </div>
  );
}
