// oramara/frontend/src/pages/admin/AdminLayout.jsx
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { auth } from '../../api.js';
import { BRAND } from '../../config/brand.js';
import UsageBar from '../../components/UsageBar.jsx';
import { useFitTables } from '../../lib/fitTables.js';

const LINKS = [
  { to: '/admin', label: 'Leads', end: true },
  { to: '/admin/finder', label: 'Lead finder' },
  { to: '/admin/analysis', label: 'Turf analysis', also: ['/admin/dashboard', '/admin/course'] },
  { to: '/admin/portal', label: 'Customer portal' },
  { to: '/admin/factory', label: 'Factory' },
  { to: '/admin/usage', label: 'API usage' },
  { to: '/admin/account', label: 'Account' }
];

export default function AdminLayout() {
  const nav = useNavigate();
  const location = useLocation();
  // On phones and iPads the menu sits in a drawer that slides in from the left
  const [menuOpen, setMenuOpen] = useState(false);
  // Tables too wide for the screen turn into stacked rows instead of scrolling sideways
  const mainRef = useRef(null);
  useFitTables(mainRef);

  // Close the drawer whenever a new page opens
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Escape closes the drawer and the page behind it stays still while it is open
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('admin-menu-lock');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('admin-menu-lock');
    };
  }, [menuOpen]);

  function logout() {
    auth.clear();
    nav('/admin/login');
  }

  const current = LINKS.find((l) => (l.end ? location.pathname === l.to : location.pathname.startsWith(l.to)));

  return (
    <div className={`admin${menuOpen ? ' admin-menu-open' : ''}`}>
      {/* Top bar shown only on phones and iPads */}
      <header className="admin-topbar">
        <button
          type="button"
          className="admin-menu-btn"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="admin-side"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span />
          <span />
          <span />
        </button>
        <a href="/admin" className="logo admin-topbar-logo">{BRAND.name}</a>
        <span className="admin-topbar-page">{current ? current.label : ''}</span>
      </header>

      <div className="admin-scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />

      <aside className="admin-side" id="admin-side">
        {/* The admin is Oramara's; FieldFalcon is only the turf analysis part of it */}
        <a href="/admin" className="logo admin-logo">
          {BRAND.name}
          <span className="admin-logo-by">Admin</span>
        </a>
        <nav>
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => (isActive || l.also?.some((p) => location.pathname.startsWith(p)) ? 'active' : '')}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <a href="/" className="admin-site-link">View website</a>
        <button className="btn btn-ghost btn-small" onClick={logout}>Log out</button>
      </aside>
      <main className="admin-main" ref={mainRef}>
        <UsageBar />
        <Outlet />
      </main>
    </div>
  );
}
