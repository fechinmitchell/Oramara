// oramara/frontend/src/components/AreaMap.jsx
// Rain, ground wetness or air at a pitch for one month, on the satellite map.
// Opens zoomed in on the club grounds: the pitch outlined and washed in the month's colour, the grounds and any
// other pitches on them outlined in white, and a tag over the pitch with this month's reading against the usual.
// The reading comes from a grid much bigger than the grounds (NASA POWER squares of about 55 by 42 km for rain and
// ground, Copernicus CAMS squares of about 11 by 7 km for air), so the whole view sits in one square.
// Wider area zooms out to show the neighbouring squares with their numbers, as a weather map would.
import { useEffect, useRef, useState } from 'react';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { SCALES, airStep, rainStep, soilStep } from '../config/pitchCauses.js';

const TILE_URL =
  import.meta.env.VITE_IMAGERY_TILE_URL ||
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_KEY = import.meta.env.VITE_IMAGERY_API_KEY;
const ATTRIBUTION = '© Esri, Maxar · OpenStreetMap · NASA POWER · Copernicus CAMS';
const MAX_ZOOM = 19;
const LABELS_FROM = 12; // the numbers on the grid squares only show when zoomed out this far

// One square: its colour, the number written on it and the line shown on hover
function cellLook(layer, c) {
  if (layer === 'rain') {
    const share = c.usualMm ? c.mm / c.usualMm : null;
    return {
      color: SCALES.rain[rainStep(share)].color,
      label: `${c.mm} mm`,
      tip: `${c.mm} mm of rain${c.usualMm ? `, usually ${c.usualMm} mm here` : ''}`
    };
  }
  if (layer === 'soil') {
    const pct = Math.round(c.wet * 100);
    return { color: SCALES.soil[soilStep(c.wet)].color, label: `${pct}%`, tip: `Ground ${pct}% wet at root depth` };
  }
  const at = airStep(c);
  const parts = [
    c.no2 != null && `traffic fumes ${c.no2} µg/m³`,
    c.pm10 != null && `dust ${c.pm10} µg/m³`,
    c.aot40 != null && `ozone dose ${c.aot40}`
  ].filter(Boolean);
  return { color: SCALES.air[at].color, label: SCALES.air[at].word, tip: `${SCALES.air[at].word} air: ${parts.join(', ')}` };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

// The tag over the pitch: what the month was and what it usually is, with two bars to compare
function tagHtml(tag, color) {
  if (!tag) return '';
  if (tag.word) {
    return `<div class="am-tag">
      <span class="am-tag-title">${esc(tag.title)}</span>
      <strong class="am-tag-big"><i style="background:${tag.color}"></i>${esc(tag.word)}</strong>
      ${tag.lines.map((l) => `<span class="am-tag-line">${esc(l)}</span>`).join('')}
    </div>`;
  }
  const top = Math.max(tag.max || 0, tag.now, tag.usual || 0) || 1;
  const bar = (v, c, label) =>
    `<div class="am-bar"><span>${label}</span><div><i style="width:${Math.max(3, (v / top) * 100)}%;background:${c}"></i></div><b>${v} ${tag.unit}</b></div>`;
  return `<div class="am-tag">
    <span class="am-tag-title">${esc(tag.title)}</span>
    <strong class="am-tag-big">${tag.now}<small>${tag.unit}</small></strong>
    ${tag.compare ? `<span class="am-tag-line">${esc(tag.compare)}</span>` : ''}
    ${tag.usual != null ? `<div class="am-bars">${bar(tag.now, color, 'This month')}${bar(tag.usual, '#c9d1cf', 'Usual')}</div>` : ''}
  </div>`;
}

const ring = (coords) => (coords || []).map(([la, lo]) => [Number(la), Number(lo)]);

export default function AreaMap({ area, layer, outline, reading }) {
  const el = useRef(null);
  const map = useRef(null);
  const group = useRef(null);
  const views = useRef({ close: null, wide: null });
  const [wide, setWide] = useState(false);

  useEffect(() => {
    if (!el.current || map.current) return undefined;
    const m = L.map(el.current, {
      zoomControl: true,
      attributionControl: true,
      rotateControl: false,
      scrollWheelZoom: false,
      maxZoom: MAX_ZOOM,
      zoomSnap: 0.25
    });
    L.tileLayer(TILE_KEY ? `${TILE_URL}?token=${TILE_KEY}` : TILE_URL, { maxZoom: MAX_ZOOM, maxNativeZoom: MAX_ZOOM, attribution: ATTRIBUTION }).addTo(m);
    group.current = L.layerGroup().addTo(m);
    const showLabels = () => el.current?.classList.toggle('am-far', m.getZoom() <= LABELS_FROM);
    m.on('zoomend', showLabels);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const grid = area?.[layer];
    if (!m || !group.current) return;
    group.current.clearLayers();
    if (!grid?.cells?.length) return;

    // The grid squares, numbered, for the wider view
    const hLat = grid.cell.lat / 2;
    const hLon = grid.cell.lon / 2;
    const wideBounds = L.latLngBounds([]);
    let pitchColor = null;
    const p = area.pitch;
    for (const c of grid.cells) {
      const look = cellLook(layer, c);
      const box = [
        [c.lat - hLat, c.lon - hLon],
        [c.lat + hLat, c.lon + hLon]
      ];
      wideBounds.extend(box);
      if (p && Math.abs(p.lat - c.lat) <= hLat && Math.abs(p.lon - c.lon) <= hLon) pitchColor = look.color;
      // The squares only show on the wider view: zoomed in, the whole view sits inside one square
      if (!wide) continue;
      L.rectangle(box, { color: '#ffffff', weight: 1.5, opacity: 0.7, fillColor: look.color, fillOpacity: 0.45 })
        .bindTooltip(look.tip, { sticky: true })
        .addTo(group.current);
      L.marker([c.lat, c.lon], {
        interactive: false,
        icon: L.divIcon({ className: 'area-label', html: `<span>${esc(look.label)}</span>`, iconSize: [70, 18], iconAnchor: [35, 9] })
      }).addTo(group.current);
    }
    const color = reading?.color || pitchColor || '#f2c14e';

    // The club grounds and the other pitches on them, in white
    const g = area.grounds;
    const closeBounds = L.latLngBounds([]);
    if (g?.grounds?.coords?.length > 2) {
      const r = ring(g.grounds.coords);
      L.polygon(r, { color: '#ffffff', weight: 2.5, dashArray: '7 6', fill: false, interactive: false }).addTo(group.current);
      closeBounds.extend(r);
    }
    for (const x of g?.pitches || []) {
      const r = ring(x.coords);
      if (r.length < 3) continue;
      L.polygon(r, { color: '#ffffff', weight: 1.8, opacity: 0.9, fillColor: '#ffffff', fillOpacity: 0.1 })
        .bindTooltip(x.name || 'Another pitch', { sticky: true })
        .addTo(group.current);
      closeBounds.extend(r);
    }

    // The pitch: washed in the month's colour with a strong white line, and the tag above it
    const own = ring(outline?.length > 2 ? outline : p?.outline);
    if (own.length > 2) {
      L.polygon(own, { color: '#ffffff', weight: 3.5, fillColor: color, fillOpacity: 0.55, interactive: false }).addTo(group.current);
      L.polygon(own, { color: '#0d1f22', weight: 1, opacity: 0.5, fill: false, interactive: false }).addTo(group.current);
      closeBounds.extend(own);
    }
    if (p) {
      const html = tagHtml(reading?.tag, color);
      // The tag points at the top edge of the pitch so the pitch itself stays in view
      const top = own.length > 2 ? own.reduce((a, b) => (b[0] > a[0] ? b : a)) : [p.lat, p.lon];
      if (wide) {
        L.circleMarker([p.lat, p.lon], { radius: 8, color: '#ffffff', weight: 3, fillColor: color, fillOpacity: 1 })
          .bindTooltip('Your pitch', { permanent: true, direction: 'top', offset: [0, -10], className: 'area-pitch-tip' })
          .addTo(group.current);
      } else if (html) {
        L.marker([top[0], own.length > 2 ? p.lon : top[1]], {
          interactive: false,
          zIndexOffset: 1000,
          icon: L.divIcon({ className: 'am-tag-wrap', html, iconSize: [0, 0], iconAnchor: [0, 0] })
        }).addTo(group.current);
      }
    }

    // Close view: the grounds with a little room around, or about 300 m around the pitch when the grounds are unknown
    let close = closeBounds.isValid() ? closeBounds : p ? L.latLng(p.lat, p.lon).toBounds(400) : wideBounds;
    if (!g?.grounds && !(g?.pitches || []).length && closeBounds.isValid()) close = closeBounds.pad(1.2);
    views.current = { close, wide: wideBounds };

    m.invalidateSize();
    const target = wide ? wideBounds : close;
    m.fitBounds(target, wide ? { padding: [10, 10] } : { paddingTopLeft: [40, 150], paddingBottomRight: [40, 40], maxZoom: 18 });
    el.current?.classList.toggle('am-far', m.getZoom() <= LABELS_FROM);
  }, [area, layer, reading?.color, reading?.tag?.title, wide]);

  const g = area?.grounds;
  return (
    <div className="am">
      <div className="area-map" ref={el} />
      <button type="button" className="am-wide" onClick={() => setWide((w) => !w)} aria-pressed={wide}>
        {wide ? 'Back to the pitch' : 'Wider area'}
      </button>
      {!wide && (
        <ul className="am-legend" aria-label="What the lines show">
          <li><i className="am-l-own" style={{ background: reading?.color || '#f2c14e' }} />Your pitch</li>
          {g?.grounds && <li><i className="am-l-grounds" />{g.grounds.name ? `${g.grounds.name} grounds` : 'Club grounds'}</li>}
          {(g?.pitches || []).length > 0 && <li><i className="am-l-other" />Other pitches</li>}
        </ul>
      )}
    </div>
  );
}
