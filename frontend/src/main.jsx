// oramara/frontend/src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { BRAND } from './config/brand.js';
import { FF } from './config/fieldfalcon.js';
import { FF_BASE, IS_FIELDFALCON } from './config/site.js';
import './styles.css';

if (IS_FIELDFALCON) {
  // FieldFalcon gets its own tab title, icon and colour
  document.title = `${FF.name} | ${FF.tagline}`;
  document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').forEach((l) => l.remove());
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.type = 'image/svg+xml';
  icon.href = '/fieldfalcon-icon.svg'; // a public file, so no /fieldfalcon in front
  document.head.appendChild(icon);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#07141c');
  document.querySelector('meta[name="description"]')?.setAttribute('content', 'FieldFalcon: free satellite turf health maps for GAA, soccer and rugby pitches and golf courses.');
} else {
  document.title = `${BRAND.product} | ${BRAND.tagline}`;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={FF_BASE || undefined} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);