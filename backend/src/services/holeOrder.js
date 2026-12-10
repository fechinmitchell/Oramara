// oramara/backend/src/services/holeOrder.js
// Puts golf holes in playing order and numbers them.
//
// Works in metres. Each hole is { start, end, len, ref, par }: the tee end and green end of its line, its length,
// and the hole number and par from OpenStreetMap when the mapper gave them.
//
// Three things decide the order, strongest first:
// 1. The club scorecard, when the admin pastes one: each hole's length (and par) is matched to a line, so
//    a hole that is not drawn on the map shows up as missing and a line that is not on the card shows up as extra.
// 2. Hole numbers already on the map (ref), as long as no number is used twice. They stay fixed.
// 3. The walk: golfers walk from each green to the next tee, each nine starts and ends near the clubhouse.
//
// The search keeps the best few thousand part orders at each hole number (a beam search), which finds the
// shortest sensible round without trying every order.

const BEAM = 2500;
const MISSING_WITH_CARD = 300; // cost of saying a scorecard hole is not drawn on the map
const MISSING_NO_CARD = 5000; // without a card a gap is only used when the map's numbers leave one
const LENGTH_SLACK = 0.08; // scorecards measure from a set tee to the green centre, lines are drawn roughly
const LENGTH_WEIGHT = 1.2;
const PAR_MISMATCH = 120;
const VIA_CLUBHOUSE = 0.6; // walking back past the clubhouse between nines costs a bit less than it looks
const NINE_END = 0.5; // each nine should finish near the clubhouse

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Valid hole numbers from the map: whole numbers, each used once. Numbers used twice are dropped (27 hole venues
// sometimes number each loop 1 to 9).
function fixedRefs(items) {
  const count = new Map();
  const refs = items.map((it) => {
    const r = Number.parseInt(it.ref, 10);
    return Number.isFinite(r) && r > 0 && r < 100 && String(r) === String(it.ref).trim() ? r : null;
  });
  refs.forEach((r) => r && count.set(r, (count.get(r) || 0) + 1));
  return refs.map((r) => (r && count.get(r) === 1 ? r : null));
}

// items: holes as above. options.card: [{ len (metres), par }] in hole order. options.clubhouse: [x, y] or null.
// Returns { numbers: hole number for each item, missing: card numbers with no line, extra: item indexes not on the card }
export function orderHoles(items, { card = null, clubhouse = null } = {}) {
  const n = items.length;
  if (!n) return { numbers: [], missing: card ? card.map((_, k) => k + 1) : [], extra: [] };
  const refs = card ? items.map(() => null) : fixedRefs(items);
  const fixed = new Map();
  refs.forEach((r, i) => r && fixed.set(r, i));
  const positions = card ? card.length : Math.max(n, ...fixed.keys());
  const freeItems = n - fixed.size;

  const walk = (fromItem, toItem, gap) => {
    const s = items[toItem].start;
    if (fromItem == null) return clubhouse ? dist(clubhouse, s) * 0.5 : 0;
    const e = items[fromItem].end;
    let w = dist(e, s);
    if (clubhouse) w = Math.min(w, (dist(e, clubhouse) + dist(clubhouse, s)) * VIA_CLUBHOUSE);
    return gap ? Math.min(w, 400) * 0.3 : w; // after a missing hole the walk says little
  };
  const fit = (i, k) => {
    if (!card) return 0;
    const want = card[k - 1];
    let c = 0;
    if (want.len > 0) c += Math.max(0, Math.abs(items[i].len - want.len) - LENGTH_SLACK * want.len) * LENGTH_WEIGHT;
    if (want.par && items[i].par && want.par !== items[i].par) c += PAR_MISMATCH;
    return c;
  };
  const nineEnd = (i, k) => (clubhouse && k % 9 === 0 ? dist(items[i].end, clubhouse) * NINE_END : 0);

  // A state is a part order: which items are used, the last real hole, and a link back to rebuild the order
  let states = [{ cost: 0, used: 0n, last: null, gap: false, usedFree: 0, pick: null, prev: null }];
  for (let k = 1; k <= positions; k++) {
    const best = new Map();
    const keep = (st) => {
      const key = `${st.used}:${st.last}`;
      const old = best.get(key);
      if (!old || st.cost < old.cost) best.set(key, st);
    };
    const freePositionsAfter = positions - k - [...fixed.keys()].filter((r) => r > k).length;
    for (const st of states) {
      if (fixed.has(k)) {
        const i = fixed.get(k);
        keep({ cost: st.cost + walk(st.last, i, st.gap) + nineEnd(i, k), used: st.used | (1n << BigInt(i)), last: i, gap: false, usedFree: st.usedFree, pick: i, prev: st });
        continue;
      }
      // This hole is not on the map. Without a card, only when the free lines still fit the places left.
      if (card || freeItems - st.usedFree <= freePositionsAfter) {
        keep({ cost: st.cost + (card ? MISSING_WITH_CARD : MISSING_NO_CARD), used: st.used, last: st.last, gap: true, usedFree: st.usedFree, pick: -1, prev: st });
      }
      for (let i = 0; i < n; i++) {
        if (refs[i] || (st.used >> BigInt(i)) & 1n) continue;
        keep({
          cost: st.cost + walk(st.last, i, st.gap) + fit(i, k) + nineEnd(i, k),
          used: st.used | (1n << BigInt(i)),
          last: i,
          gap: false,
          usedFree: st.usedFree + 1,
          pick: i,
          prev: st
        });
      }
    }
    states = [...best.values()].sort((a, b) => a.cost - b.cost).slice(0, BEAM);
  }

  // Without a card every line must have a number
  const done = card ? states : states.filter((st) => st.usedFree === freeItems);
  let st = (done.length ? done : states)[0];
  const picks = [];
  for (; st && st.prev; st = st.prev) picks.unshift(st.pick);

  const numbers = new Array(n).fill(null);
  const missing = [];
  picks.forEach((i, idx) => (i >= 0 ? (numbers[i] = idx + 1) : missing.push(idx + 1)));
  // Lines left over (not on the card) go after the last hole, in the order they were found
  const extra = [];
  let next = positions;
  numbers.forEach((v, i) => {
    if (v == null) {
      numbers[i] = ++next;
      extra.push(i);
    }
  });
  return { numbers, missing, extra };
}

// Reads a pasted scorecard: hole lengths in order, and optionally the pars. Totals (Out, In, Total) are
// left out by size: a hole is 40 to 800 long, a par 3 to 6, and every total is bigger than that.
export function parseScorecard(lengthsText, parsText, unit) {
  const nums = (t) => (String(t || '').match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const lens = nums(lengthsText).filter((v) => v >= 40 && v <= 800);
  const pars = nums(parsText).filter((v) => v >= 3 && v <= 6 && Number.isInteger(v));
  const toM = unit === 'm' ? 1 : 0.9144;
  const count = Math.min(Math.max(lens.length, pars.length), 72);
  const card = [];
  for (let k = 0; k < count; k++) card.push({ len: lens[k] ? Math.round(lens[k] * toM) : 0, par: pars[k] || null });
  return card;
}

// ---------- The same, for holes as the course page keeps them (latitude and longitude) ----------

const mid = (poly) => [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];

// holes: [{ n, par, lengthM, line, tees, green }] in lat, lon. clubhouse: [lat, lon] or null.
// card: from parseScorecard, or null to order by the walk and any fixed numbers alone.
// Returns { moves: [{ from, to, par }] for every hole, missing: [{ n, lengthM, par }], extra: [new numbers not on the card] }
export function renumberCourse(holes, { card = null, clubhouse = null } = {}) {
  const all = holes.flatMap((h) => [...(h.line || []), ...(h.green || []), ...(h.tees || []).flat()]);
  if (!all.length) return { moves: holes.map((h) => ({ from: h.n, to: h.n, par: h.par })), missing: [], extra: [] };
  const [lat0, lon0] = all[0];
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xy = ([lat, lon]) => [(lon - lon0) * 111320 * k, (lat - lat0) * 111320];
  const items = holes.map((h) => {
    const line = (h.line || []).length >= 2 ? h.line : null;
    const start = line ? line[0] : h.tees?.length ? mid(h.tees[0]) : h.green ? mid(h.green) : all[0];
    const end = line ? line[line.length - 1] : h.green ? mid(h.green) : start;
    const len = h.lengthM || Math.round(dist(xy(start), xy(end)));
    return { start: xy(start), end: xy(end), len, ref: null, par: null };
  });
  const { numbers, missing, extra } = orderHoles(items, { card, clubhouse: clubhouse ? xy(clubhouse) : null });
  const moves = holes.map((h, i) => {
    const want = card && numbers[i] <= card.length ? card[numbers[i] - 1] : null;
    return { from: h.n, to: numbers[i], par: want?.par || h.par };
  });
  return {
    moves,
    missing: missing.map((n) => ({ n, lengthM: card?.[n - 1]?.len || null, par: card?.[n - 1]?.par || null })),
    extra: extra.map((i) => numbers[i])
  };
}
