// oramara/frontend/src/fieldfalcon/FFAuth.jsx
// FieldFalcon sign up and log in page. The form itself is AuthForm, which the app map also shows in a box.
// New accounts and anyone who drew a pitch first go straight into the app.
import { useNavigate } from 'react-router-dom';
import FFLogo from './FFLogo.jsx';
import AuthForm from './AuthForm.jsx';
import { CLIFDEN_REPORT } from '../config/clifdenReport.js';
import './ff.css';
import { loadDraft } from './drawPitch.js';

export default function FFAuth({ mode = 'signup' }) {
  const nav = useNavigate();
  const report = CLIFDEN_REPORT;

  return (
    <div className="ff ff-auth">
      <div className="ff-auth-form">
        <FFLogo light={false} />
        <AuthForm
          key={mode}
          mode={mode}
          onMode={(m) => nav(m === 'login' ? '/login' : '/signup')}
          onDone={({ signup }) => nav(signup || loadDraft() ? '/app' : '/portal')}
        />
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
