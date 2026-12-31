// The rules of the game, with no pictures and no wallet. Same rules as in contracts/Fleas.sol.
// A place is one NFT: collection number * 100000 + token number.
const GAP = 10, ALL = 255;
const keyOf = (col, num) => col * 100000 + num, colOf = key => key / 100000 | 0, numOf = key => key % 100000;
const ownerAt = (w, key) => w.own[colOf(key)]?.[numOf(key)] || 0;

// The nearest living NFT with a smaller (-1) or larger (1) number. Burned ones and closed wallets do not count.
function beside(w, key, way, shut = new Set()) {
  const col = colOf(key), list = w.own[col] || [];
  for (let i = 1; i <= GAP; i++) { const n = numOf(key) + i * way, o = n >= 0 && list[n]; if (o && !shut.has(o)) return keyOf(col, n); }
  return -1;
}
// Where a flea can jump: next door on both sides, or any NFT in the same wallet.
function moves(w, key, shut = new Set()) {
  const o = ownerAt(w, key), mates = o && !shut.has(o) ? w.held.get(o) || [] : [];
  return { prev: beside(w, key, -1, shut), next: beside(w, key, 1, shut), mates: mates.filter(k => k !== key) };
}
const newFlea = (name, dna) => ({ name, dna, at: -1, wears: 0, used: [], jumps: 0, rides: 0, trail: [] });
// A new collection gives an item, but every wallet gives only one.
const gives = (f, key, wallet) => !(f.wears >> colOf(key) & 1) && !f.used.includes(wallet);

// The flea is on an NFT now. kind: born, jump or ride (the NFT was sold with the flea on it). wallet: an address.
function arrive(f, key, wallet, kind, time = 0) {
  const item = gives(f, key, wallet);
  if (item) { f.wears |= 1 << colOf(key); f.used.push(wallet); }
  if (kind === 'jump') f.jumps++;
  if (kind === 'ride') f.rides++;
  f.at = key; f.trail.push({ key, wallet, kind, item, time });
  return item;
}

// The first jump towards the nearest new item: { go, jumps, item } or null. Every wallet is opened only once.
function nearest(w, f, shut = new Set()) {
  const from = new Map([[f.at, -1]]), open = new Set(), used = new Set(f.used); let ring = [f.at];
  for (let n = 1; ring.length && n <= 60; n++) {
    const wider = [];
    for (const key of ring) {
      const o = ownerAt(w, key), m = open.has(o) ? { prev: beside(w, key, -1, shut), next: beside(w, key, 1, shut), mates: [] } : moves(w, key, shut);
      open.add(o);
      for (const k of [m.prev, m.next, ...m.mates]) {
        if (k < 0 || from.has(k)) continue;
        from.set(k, key);
        if (!(f.wears >> colOf(k) & 1) && !used.has(w.wallets[ownerAt(w, k)])) { let go = k; while (from.get(go) !== f.at) go = from.get(go); return { go, jumps: n, item: colOf(k) }; }
        wider.push(k);
      }
    }
    ring = wider;
  }
  return null;
}
const count = v => { let n = 0; for (; v; v &= v - 1) n++; return n; };
module.exports = { GAP, ALL, keyOf, colOf, numOf, ownerAt, beside, moves, newFlea, gives, arrive, nearest, count };
