// oramara/frontend/src/fieldfalcon/FFHeader.jsx
import { ffPath } from '../config/site.js';
import FFLogo from './FFLogo.jsx';

const LINKS = [
  { href: '/#how', label: 'How it works' },
  { href: '/#features', label: 'Features' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'Questions' }
];

export default function FFHeader({ onStart }) {
  return (
    <header className="ff-header">
      <div className="container ff-header-inner">
        <FFLogo />
        <nav className="ff-nav">
          {LINKS.map((l) => (
            <a key={l.href} href={ffPath(l.href)} className="ff-nav-link">
              {l.label}
            </a>
          ))}
          <a href={ffPath('/login')} className="ff-nav-login">Log in</a>
          <a href={ffPath(onStart ? '/#start' : '/signup')} onClick={onStart} className="ff-btn ff-btn-turf ff-btn-small">Start free</a>
        </nav>
      </div>
    </header>
  );
}
