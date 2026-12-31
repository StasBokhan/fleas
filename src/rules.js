// The rules of the game, with no pictures and no wallet. Same order of steps as in contracts/Fleas.sol.
const ROWS = 8, COLS = 9, CELLS = ROWS * COLS, OWNER_COUNT = 10, SALES = 2, ALL = (1 << ROWS) - 1;
const rowOf = c => c / COLS | 0, numOf = c => c % COLS + 1, cellAt = (row, num) => row * COLS + num - 1;

// Randomness from a number: the same quilt number gives everyone the same quilt.
function rand(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const mix = (no, a, b) => Math.imul(no + 7919, 2654435761 | 0) ^ Math.imul(a + 131, 40503) ^ Math.imul(b + 17, 92837111);

// Quilt number no: who owns which patch and where the fleas wake up (the first one is yours).
function makeQuilt(no) {
  const r = rand(mix(no, 0, 0)), own = Array.from({ length: CELLS }, (_, i) => i % OWNER_COUNT);
  for (let i = CELLS - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [own[i], own[j]] = [own[j], own[i]]; }
  const starts = [];
  while (starts.length < 4) { const c = r() * CELLS | 0; if (!starts.includes(c)) starts.push(c); }
  return { own, starts };
}

// What gets sold in the night after a given day. It never depends on the player, so a quilt is fair to everyone.
function salesOn(no, day, own) {
  const r = rand(mix(no, 1, day)), now = own.slice(), list = [];
  for (let k = 0; k < SALES; k++) {
    const c = r() * CELLS | 0; let w = r() * OWNER_COUNT | 0;
    if (w === now[c]) w = (w + 1) % OWNER_COUNT;
    now[c] = w; list.push([c, w]);
  }
  return list;
}

// Where a flea can jump: the next number of the same fabric, or any patch of the same owner.
function moves(own, c) {
  const list = [];
  if (c % COLS > 0) list.push(c - 1);
  if (c % COLS < COLS - 1) list.push(c + 1);
  own.forEach((w, t) => { if (w === own[c] && t !== c && !list.includes(t)) list.push(t); });
  return list;
}

const newFlea = (name, dna) => ({ name, dna, cell: -1, wears: 0, used: [], jumps: 0, rides: 0, trail: [], done: 0 });
// A new fabric gives an item, but every owner gives only one.
const gives = (f, c, owner) => !(f.wears >> rowOf(c) & 1) && !f.used.includes(owner);

// The flea is on a patch now. kind: born, jump or ride (the patch was sold with the flea on it).
function arrive(f, c, owner, day, kind) {
  const item = gives(f, c, owner);
  if (item) { f.wears |= 1 << rowOf(c); f.used.push(owner); }
  if (kind === 'jump') f.jumps++;
  if (kind === 'ride') f.rides++;
  f.cell = c;
  f.trail.push({ day, cell: c, wallet: owner, kind, item });
  if (f.wears === ALL && !f.done) f.done = day;
  return item;
}

// The first jump towards the nearest new item. Returns [where, how many jumps] or null.
function nearest(own, f) {
  const queue = [[f.cell, -1, 0]], seen = new Set([f.cell]);
  for (const [c, first, n] of queue) for (const t of moves(own, c)) {
    if (seen.has(t)) continue;
    seen.add(t);
    const go = first < 0 ? t : first;
    if (gives(f, t, own[t])) return [go, n + 1];
    queue.push([t, go, n + 1]);
  }
  return null;
}

// The neighbours: half of the time they head for an item, otherwise they jump anywhere.
function botMove(own, f, r) {
  if (f.done) return -1;
  const near = r() < .5 && nearest(own, f);
  if (near) return near[0];
  const list = moves(own, f.cell);
  return list[r() * list.length | 0];
}

// The best possible result on a quilt: every route, day by day. Waiting in place is allowed too.
// Older states are only revisited where last night's sale has changed the moves.
function best(no, start, limit = 40) {
  const own = makeQuilt(no).own, S = 1 << ROWS, seen = new Uint32Array((CELLS * S << OWNER_COUNT) / 32 + 1);
  const at = Array.from({ length: CELLS }, () => []), done = new Int32Array(CELLS);
  const land = (c, w, u) => {
    const o = own[c], b = 1 << rowOf(c);
    if (!(w & b) && !(u >> o & 1)) { w |= b; u |= 1 << o; }
    const k = (u * S + w) * CELLS + c;
    if (!(seen[k >>> 5] >>> (k & 31) & 1)) { seen[k >>> 5] |= 1 << (k & 31); at[c].push(u * S + w); }
    return w === ALL;
  };
  land(start, 0, 0);
  for (let day = 1; day <= limit; day++) {
    const size = at.map(list => list.length);
    for (let c = 0; c < CELLS; c++) for (const t of moves(own, c)) for (let i = done[c]; i < size[c]; i++) {
      const x = at[c][i], w = x % S;
      if (land(t, w, (x - w) / S)) return day;
    }
    size.forEach((n, c) => done[c] = n);
    const sales = salesOn(no, day, own);
    for (const [cell, w] of sales) {
      const dirty = () => { done[cell] = 0; moves(own, cell).forEach(c => done[c] = 0); };
      dirty(); own[cell] = w; dirty();
      for (const x of at[cell].slice()) { const v = x % S; if (land(cell, v, (x - v) / S)) return day; } // the ride itself can bring an item
    }
  }
  return 0;
}

module.exports = { ROWS, COLS, CELLS, OWNER_COUNT, SALES, ALL, rowOf, numOf, cellAt, rand, mix, makeQuilt, salesOn, moves, newFlea, gives, arrive, nearest, botMove, best };
