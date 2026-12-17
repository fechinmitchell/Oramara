// oramara/frontend/src/components/Loader.jsx
// The Oramara loading mark: Atlantic waves rolling inside a gold ring, with a short line saying what is loading.
// size "page" sits centred in the space it is given, "inline" sits beside its words, "small" is the ring alone.
// tone "dark" is for dark panels such as the map overlay. Colours come from CSS variables, so FieldFalcon can tint it.
import { useId } from 'react';
import './loader.css';

// One wave length is 50 units, so sliding a 200 unit path by 100 loops without a seam
const WAVE = (y, h) =>
  `M0,${y} Q12.5,${y - h} 25,${y} T50,${y} T75,${y} T100,${y} T125,${y} T150,${y} T175,${y} T200,${y} V100 H0 Z`;

export default function Loader({ label = 'Loading', size = 'page', tone = 'light', className = '' }) {
  const clip = `oramara-wave-${useId().replace(/:/g, '')}`;
  const Tag = size === 'page' ? 'div' : 'span';
  return (
    <Tag className={`loader loader-${size} loader-${tone} ${className}`} role="status" aria-live="polite">
      <svg className="loader-mark" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id={clip}>
            <circle cx="50" cy="50" r="44" />
          </clipPath>
        </defs>
        <circle className="loader-sky" cx="50" cy="50" r="44" />
        <g clipPath={`url(#${clip})`}>
          <g className="loader-tide">
            <path className="loader-wave loader-wave-back" d={WAVE(54, 7)} />
            <path className="loader-wave loader-wave-mid" d={WAVE(60, 6)} />
            <path className="loader-wave loader-wave-front" d={WAVE(66, 5)} />
          </g>
        </g>
        <circle className="loader-ring" cx="50" cy="50" r="46" />
      </svg>
      {size !== 'small' && label && <span className="loader-label">{label}</span>}
    </Tag>
  );
}
