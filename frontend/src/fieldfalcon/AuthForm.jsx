// oramara/frontend/src/fieldfalcon/AuthForm.jsx
// The FieldFalcon sign up and log in form on its own, so it can sit on the sign up page or in a box over the app map
// without the person losing what they were doing. Sign up makes a free account straight away and logs them in.
import { useEffect, useRef, useState } from 'react';
import { portalApi, portalAuth } from '../pages/portal/portalApi.js';
import { wakeServer } from '../config/apiBase.js';
import { FF } from '../config/fieldfalcon.js';

const SPORTS = [
  { id: 'gaa', label: 'GAA' },
  { id: 'soccer', label: 'Soccer' },
  { id: 'rugby', label: 'Rugby' },
  { id: 'golf', label: 'Golf' },
  { id: 'other', label: 'Other' }
];

// mode: 'signup' or 'login'. onMode is told when they switch. onDone runs once they are logged in.
export default function AuthForm({ mode = 'signup', onMode, onDone, compact = false, intro = '', clubName = '', sport = 'gaa' }) {
  const signup = mode === 'signup';
  const [form, setForm] = useState({ name: '', email: '', password: '', clubName, sport, ff_extra: '' });
  const [error, setError] = useState('');
  const [hasAccount, setHasAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    wakeServer(); // the free server sleeps when idle; wake it while they type
    setError('');
    setHasAccount(false);
  }, [mode]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const switchMode = (m) => onMode?.(m);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setHasAccount(false);
    try {
      const body = signup ? { ...form, fillMs: Date.now() - startedAt.current } : { email: form.email, password: form.password };
      const { token } = await portalApi(signup ? '/signup' : '/login', { method: 'POST', body });
      portalAuth.set(token);
      onDone?.({ signup });
    } catch (err) {
      setError(err.message);
      if (err.data?.code === 'has_account') setHasAccount(true);
    } finally {
      setBusy(false);
    }
  }

  return (
      <form onSubmit={submit} className={`ff-auth-card ${compact ? 'compact' : ''}`}>
        {compact ? <h2>{signup ? 'Make your free account' : 'Log in'}</h2> : <h1>{signup ? 'Start free' : 'Welcome back'}</h1>}
        <p className="ff-muted">
          {intro || (signup ? 'Make your free account and see your turf from above. No card needed.' : 'Log in to see your maps and your care plan.')}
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
            {error}{' '}
                {hasAccount && signup && (
                  <button type="button" className="ff-linkbtn" onClick={() => switchMode('login')}>
                    Log in here
                  </button>
                )}
          </p>
        )}

        <button className="ff-btn ff-btn-dark ff-btn-big" disabled={busy}>
          {busy ? (signup ? 'Making your account...' : 'Logging in...') : signup ? 'Create my free account' : 'Log in'}
        </button>

        {signup ? (
          <p className="ff-auth-switch">
            Already have an account?{' '}
                <button type="button" className="ff-linkbtn" onClick={() => switchMode('login')}>
                  Log in
                </button>
          </p>
        ) : (
          <>
            <p className="ff-auth-switch">
              New to {FF.name}?{' '}
                  <button type="button" className="ff-linkbtn" onClick={() => switchMode('signup')}>
                    Start free
                  </button>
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
  );
}
