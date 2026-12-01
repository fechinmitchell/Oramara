// oramara/frontend/src/components/Header.jsx
import { Link, useLocation } from 'react-router-dom';
import { BRAND, TECH } from '../config/brand.js';

// Internal links use the router so the address stays clean and the page does not reload.
// FieldFalcon and the admin load their own apps, so they stay as plain links.
const LINKS = [
  { to: '/product', label: 'Products' },
  { href: '/fieldfalcon', label: TECH.name },
  { to: '/research', label: 'Research' },
  { to: '/dose-guide', label: 'Dose guide' },
  { to: '/pricing', label: 'Pricing' }
];

export default function Header() {
  const { pathname } = useLocation();

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="logo">{BRAND.name}</Link>
        <nav className="site-nav">
          {LINKS.map((l) =>
            l.to ? (
              <Link key={l.to} to={l.to} className={pathname === l.to ? 'active' : undefined}>
                {l.label}
              </Link>
            ) : (
              <a key={l.href} href={l.href}>{l.label}</a>
            )
          )}
          <a href="/admin" className="nav-login">Log in</a>
          <Link to="/contact" className="btn btn-gold btn-small">Free sample</Link>
        </nav>
      </div>
    </header>
  );
}
