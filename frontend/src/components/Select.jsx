// oramara/frontend/src/components/Select.jsx
// Our own dropdown, used everywhere instead of the phone's or browser's built in one, so it looks
// the same on iPhone, Android and computers. Drop in for <select>: same value, onChange and <option>s,
// and onChange still gets e.target.value as a string. On phones the list opens as a sheet from the bottom.
import { Children, Fragment, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './select.css';

// Plain text of an option's children, which can be a mix of strings, numbers and arrays
function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
}

// Every <option> inside, also through fragments and mapped arrays
function readOptions(children, out = []) {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) return readOptions(child.props.children, out);
    if (child.type === 'option') {
      const label = textOf(child.props.children);
      const value = child.props.value !== undefined ? String(child.props.value) : label;
      out.push({ value, label, disabled: !!child.props.disabled });
    }
    return undefined;
  });
  return out;
}

const PHONE = '(max-width: 600px)';

export default function Select({ value, onChange, children, disabled, className = '', title, id, ...rest }) {
  const options = useMemo(() => readOptions(children), [children]);
  const current = String(value ?? '');
  const selectedIndex = options.findIndex((o) => o.value === current);
  const shown = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState(null);
  const [sheet, setSheet] = useState(false);
  const [heading, setHeading] = useState('');
  const btn = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const uid = useId().replace(/:/g, '');
  const listId = `dd-list-${uid}`;
  const optId = (i) => `dd-opt-${uid}-${i}`;

  const ariaLabel = rest['aria-label'];

  const place_ = useCallback(() => {
    const el = btn.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 220 && above > below;
    setPlace({
      left: Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 180) - 8)),
      minWidth: r.width,
      top: up ? undefined : r.bottom + 4,
      bottom: up ? window.innerHeight - r.top + 4 : undefined,
      maxHeight: Math.max(160, Math.min(320, up ? above : below))
    });
  }, []);

  function openList() {
    if (disabled || !options.length) return;
    const phone = window.matchMedia ? window.matchMedia(PHONE).matches : false;
    setSheet(phone);
    // The phone sheet is headed with the field's name: its aria-label, title or the words of the label around it
    let name = ariaLabel || title || '';
    const lab = btn.current?.closest('label');
    if (!name && lab) {
      const copy = lab.cloneNode(true);
      copy.querySelectorAll('.dd, small, input, button').forEach((n) => n.remove());
      name = copy.textContent.replace(/\s+/g, ' ').trim().slice(0, 48);
    }
    setHeading(name);
    if (!phone) place_();
    setActive(selectedIndex >= 0 ? selectedIndex : options.findIndex((o) => !o.disabled));
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) btn.current?.focus({ preventScroll: true });
  }

  function choose(i) {
    const o = options[i];
    if (!o || o.disabled) return;
    if (o.value !== current && onChange) onChange({ target: { value: o.value }, currentTarget: { value: o.value } });
    close();
  }

  function step(from, dir) {
    let i = from;
    for (let n = 0; n < options.length; n++) {
      i += dir;
      if (i < 0 || i >= options.length) return from;
      if (!options[i].disabled) return i;
    }
    return from;
  }

  // Typing letters jumps to the first option that starts with them, like the built in dropdown
  function typeAhead(key) {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at < 700 ? t.text + key.toLowerCase() : key.toLowerCase();
    t.at = now;
    const start = open ? active : selectedIndex;
    const order = [...options.keys()].map((k) => (k + Math.max(0, start) + (t.text.length === 1 ? 1 : 0)) % options.length);
    const hit = order.find((k) => !options[k].disabled && options[k].label.toLowerCase().startsWith(t.text));
    return hit;
  }

  function onKeyDown(e) {
    if (disabled) return;
    const k = e.key;
    if (!open) {
      if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') {
        e.preventDefault();
        openList();
      } else if (k.length === 1 && /\S/.test(k)) {
        const hit = typeAhead(k);
        if (hit !== undefined && options[hit].value !== current && onChange) onChange({ target: { value: options[hit].value }, currentTarget: { value: options[hit].value } });
      }
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      close();
    } else if (k === 'Tab') {
      close(false);
    } else if (k === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (k === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => step(a, -1));
    } else if (k === 'Home') {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (k === 'End') {
      e.preventDefault();
      setActive(step(options.length, -1));
    } else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      choose(active);
    } else if (k.length === 1 && /\S/.test(k)) {
      const hit = typeAhead(k);
      if (hit !== undefined) setActive(hit);
    }
  }

  // Keep the highlighted option in view
  useLayoutEffect(() => {
    if (!open || active < 0 || !list.current) return;
    const el = list.current.querySelector(`#${optId(active)}`);
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [open, active]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close when tapping outside, follow the button when the page scrolls, close on resize
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (btn.current?.contains(e.target) || list.current?.contains(e.target)) return;
      close(false);
    };
    let raf = 0;
    const onScroll = (e) => {
      if (sheet || list.current?.contains(e.target)) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place_);
    };
    const onResize = () => close(false);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    if (sheet) document.body.classList.add('dd-lock');
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf);
      document.body.classList.remove('dd-lock');
    };
  }, [open, sheet, place_]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = options.map((o, i) => (
    <li
      key={`${o.value}-${i}`}
      id={optId(i)}
      role="option"
      aria-selected={i === selectedIndex}
      aria-disabled={o.disabled || undefined}
      className={`dd-opt${i === active ? ' is-active' : ''}${i === selectedIndex ? ' is-selected' : ''}${o.disabled ? ' is-disabled' : ''}`}
      onPointerMove={() => !o.disabled && setActive(i)}
      onClick={() => choose(i)}
    >
      <span className="dd-opt-label">{o.label}</span>
      {i === selectedIndex && (
        <svg className="dd-tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" /></svg>
      )}
    </li>
  ));

  const popup = open
    ? createPortal(
        sheet ? (
          <div className="dd-sheet-bg" onClick={(e) => e.target === e.currentTarget && close()}>
            <div className="dd-sheet" role="dialog" aria-label={heading || 'Choose an option'}>
              <div className="dd-sheet-grip" aria-hidden="true" />
              {heading && <div className="dd-sheet-title">{heading}</div>}
              <ul ref={list} id={listId} role="listbox" className="dd-list dd-list-sheet" tabIndex={-1}>
                {items}
              </ul>
              <button type="button" className="dd-sheet-cancel" onClick={() => close()}>Cancel</button>
            </div>
          </div>
        ) : (
          <ul
            ref={list}
            id={listId}
            role="listbox"
            className="dd-list dd-pop"
            tabIndex={-1}
            style={place ? { left: place.left, top: place.top, bottom: place.bottom, minWidth: place.minWidth, maxHeight: place.maxHeight } : undefined}
          >
            {items}
          </ul>
        ),
        document.body
      )
    : null;

  return (
    <>
      <button
        type="button"
        ref={btn}
        id={id}
        className={`dd ${className}`.trim()}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? optId(active) : undefined}
        disabled={disabled}
        title={title}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        {...rest}
      >
        {/* Every label sits in the same cell so the box is as wide as the longest one, like a normal dropdown */}
        <span className="dd-value">
          {options.map((o, i) => (
            <span key={`${o.value}-${i}`} className={o === shown ? 'dd-shown' : 'dd-sizer'} aria-hidden={o === shown ? undefined : true}>
              {o.label}
            </span>
          ))}
        </span>
        <svg className="dd-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
      </button>
      {popup}
    </>
  );
}
