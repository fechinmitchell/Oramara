// oramara/frontend/src/fieldfalcon/FFFooter.jsx
import FFLogo from './FFLogo.jsx';
import { FF } from '../config/fieldfalcon.js';
import { SITE_URLS, ffPath } from '../config/site.js';

export default function FFFooter() {
  return (
    <footer className="ff-footer">
      <div className="container ff-footer-inner">
        <div>
          <FFLogo />
          <p className="ff-footer-by">
            Made in Connemara {FF.byline}. <a href={SITE_URLS.oramara}>Visit Oramara</a>
          </p>
        </div>
        <div className="ff-footer-links">
          <a href={ffPath('/#pricing')}>Pricing</a>
          <a href={ffPath('/#faq')}>Questions</a>
          <a href={ffPath('/login')}>Log in</a>
          <a href={`mailto:${FF.email}`}>{FF.email}</a>
        </div>
      </div>
      <div className="container ff-footer-fine">
        © {new Date().getFullYear()} {FF.name} {FF.byline}. Maps are a guide for your grounds team, not a diagnosis.
      </div>
    </footer>
  );
}
