// oramara/frontend/src/components/AreaMap.jsx
// Rain, ground wetness or air over the wider area around a pitch for one month, on the satellite map.
// Each coloured square is one square of the source grid (NASA POWER for rain and ground, Copernicus CAMS for air)
// and the pitch sits in gold with a pin, so you can see how the pitch's area compares with its neighbours.
import { useEffect, useRef } from 'react';
import L from '../lib/leaflet.js';
import 'leaflet/dist/leaflet.css';
import { SCALES, airStep, rainStep, soilStep } from '../config/pitchCauses.js';

const TILE_URL =
  import.meta.env.VITE_IMAGERY_TILE_URL ||
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TILE_KEY = import.meta.env.VITE_IMAGERY_API_KEY;
const ATTRIBUTION = 'Imagery © Esri, Maxar, Earthstar Geographics · Rain and ground: NASA POWER · Air: Copernicus CAMS';

// One square: its colour, the number written on it and the line shown on hover
function cellLook(layer, c) {
  if (layer === 'rain') {
    const share = c.usualMm ? c.mm / c.usualMm : null;
    return {
      color: SCALES.rain[rainStep(share)].color,
      label: `${c.mm}`,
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
  return { color: SCALES.air[at].color, label: '', tip: `${SCALES.air[at].word} air: ${parts.join(', ')}` };
}

export default function AreaMap({ area, layer, outline }) {
  const el = useRef(null);
  const map = useRef(null);
  const group = useRef(null);

  useEffect(() => {
    if (!el.current || map.current) return undefined;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true, rotateControl: false, scrollWheelZoom: false, maxZoom: 16, zoomSnap: 0.25 });
    L.tileLayer(TILE_KEY ? `${TILE_URL}?token=${TILE_KEY}` : TILE_URL, { maxZoom: 16, attribution: ATTRIBUTION }).addTo(m);
    group.current = L.layerGroup().addTo(m);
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

    const hLat = grid.cell.lat / 2;
    const hLon = grid.cell.lon / 2;
    const bounds = L.latLngBounds([]);
    for (const c of grid.cells) {
      const look = cellLook(layer, c);
      const box = [
        [c.lat - hLat, c.lon - hLon],
        [c.lat + hLat, c.lon + hLon]
      ];
      bounds.extend(box);
      L.rectangle(box, { color: '#ffffff', weight: 1, opacity: 0.55, fillColor: look.color, fillOpacity: 0.62 })
        .bindTooltip(look.tip, { sticky: true })
        .addTo(group.current);
      if (look.label) {
        L.marker([c.lat, c.lon], {
          interactive: false,
          icon: L.divIcon({ className: 'area-label', html: `<span>${look.label}</span>`, iconSize: [48, 18], iconAnchor: [24, 9] })
        }).addTo(group.current);
      }
    }

    // The pitch: gold outline and a pin with its name, on top of everything
    const p = area.pitch;
    if (outline?.length > 2) L.polygon(outline, { color: '#f2c14e', weight: 3, fillOpacity: 0.25, fillColor: '#f2c14e' }).addTo(group.current);
    if (p) {
      L.circleMarker([p.lat, p.lon], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#d9a32b', fillOpacity: 1 })
        .bindTooltip('Your pitch', { permanent: true, direction: 'top', offset: [0, -10], className: 'area-pitch-tip' })
        .addTo(group.current);
    }
    m.invalidateSize();
    m.fitBounds(bounds, { padding: [10, 10] });
  }, [area, layer]);

  return <div className="area-map" ref={el} />;
}
