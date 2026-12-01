// oramara/frontend/src/fieldfalcon/FFLogo.jsx
// The FieldFalcon mark: a falcon's swept wings over a target, with the word next to it.
import { ffPath } from '../config/site.js';

export function FFMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="ff-mark">
      <rect width="40" height="40" rx="10" fill="var(--ff-night-2)" />
      <circle cx="20" cy="22" r="11" fill="none" stroke="var(--ff-turf)" strokeWidth="1.6" opacity="0.55" />
      <circle cx="20" cy="22" r="5" fill="none" stroke="var(--ff-turf)" strokeWidth="1.6" opacity="0.8" />
      <path d="M5 14 L20 8.5 L35 14 L27 14.5 L20 21 L13 14.5 Z" fill="var(--ff-sky)" />
    </svg>
  );
}

export default function FFLogo({ href = '/', light = true }) {
  return (
    <a href={ffPath(href)} className={`ff-logo ${light ? 'ff-logo-light' : ''}`}>
      <FFMark />
      <span>
        Field<strong>Falcon</strong>
      </span>
    </a>
  );
}
