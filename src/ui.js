// The screen: quilt, flea, diary, circus. Rules come from rules.js, drawings from art.js, words from text.js.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('fleas.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('fleas.' + k, JSON.stringify(v)); } catch { /* the game works without storage too */ } },
};
let sound = store.get('sound') !== false, withNet = false, onWords = () => {}, game = null; // game is solo or chain, both have the same shape

// ---------------------------------------------------------------- words
const short = a => a.slice(0, 6) + '…' + a.slice(-4);
const isMine = key => typeof key === 'string' && !!game && key === game.wallet;
const whoIs = key => isMine(key) ? T.you : typeof key === 'number' ? OWNERS[key] : short(key);
const patchOf = key => isMine(key) ? T.mine : T.of(whoIs(key));
const usedBy = key => isMine(key) ? T.usedMine : T.used(whoIs(key));
const patchName = c => T.patch(T.fabric[rowOf(c)], numOf(c));
const fill = (s, map) => s.replace(/\{(\w+)\}/g, (_, k) => map[k]);
const big = s => s[0].toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- shapes: every owner has one
const wavy = (n, r, d) => Array.from({ length: 60 }, (_, i) => { const a = i / 60 * 2 * Math.PI, q = r + d * Math.cos(n * a); return `${(q * Math.sin(a)).toFixed(1)} ${(-q * Math.cos(a)).toFixed(1)}`; }).join('L');
const SHAPES = [
  'M0-17a17 17 0 1 0 .1 0z', 'M-11-16h22q5 0 5 5v22q0 5-5 5h-22q-5 0-5-5v-22q0-5 5-5z', `M${wavy(6, 16, 4.5)}z`, 'M0-21 21 0 0 21-21 0z',
  'M0 19C-26 2-20-17-10-17-4-17 0-13 0-10 0-13 4-17 10-17 20-17 26 2 0 19z', `M${Array.from({ length: 10 }, (_, i) => { const a = i / 5 * Math.PI, q = i % 2 ? 10 : 22; return `${(q * Math.sin(a)).toFixed(1)} ${(-q * Math.cos(a)).toFixed(1)}`; }).join('L')}z`,
  'M0-18a18 18 0 1 0 .1 0zM0-8a8 8 0 1 1-.1 0z', 'M6-18a18 18 0 1 0 12 25A17 17 0 0 1 6-18z', 'M0-19 20 16H-20z', 'M-6-19H6V-6H19V6H6V19H-6V6H-19V-6H-6z',
];
const shapeDefs = SHAPES.map((d, i) => `<path id="w${i}" d="${d}" fill="${D}" stroke="${D}" stroke-width="2" stroke-linejoin="round"/>`).join('');
// A real wallet gets a circle with two characters of its address, yours is filled.
const shape = key => key === null ? '' : typeof key === 'number' ? `<use href="#w${key}"/>`
  : `<circle r="24" fill="${isMine(key) ? '#2f49d1' : '#fff'}" ${isMine(key) ? '' : `stroke="${D}" stroke-width="2.5"`}/><text y="8" text-anchor="middle" font-weight="600" font-size="${isMine(key) ? 20 : 24}" fill="${isMine(key) ? '#fff' : D}">${isMine(key) ? T.you : key.slice(2, 4)}</text>`;

const ICON = { shirt: '58 66 120 120', scarf: '95 84 98 98', balloon: '-11 -1 122 122', cape: '-3 49 148 148', boots: '88 158 78 78', hat: '103 -6 110 110', glasses: '113 48 88 88', suitcase: '149 146 76 76' };
const icon = (i, at = '') => `<svg ${at} overflow="${i === 4 ? 'hidden' : 'visible'}" viewBox="${ICON[FABRICS[i].item]}"><g stroke="${D}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${ITEMS[FABRICS[i].item]}</g></svg>`;

// The same picture the contract draws. A practice flea has no name tag.
const poster = (f, wears = f.wears, cell = f.cell) => {
  const svg = picture({ id: f.id || 0, nick: esc(f.name), dna: f.dna, wears, col: rowOf(cell) });
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(f.id ? svg : svg.replace(/<text[^]*<\/text>/, '').replace('translate(32 22)', 'translate(32 36)'));
};

// ---------------------------------------------------------------- sound
let audio;
function tone(from, to, ms, type = 'sine', loud = .07, delay = 0) {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000);
  } catch { /* sound is optional */ }
}
const boing = () => { tone(160, 540, 170); tone(540, 230, 190, 'sine', .045, .17); };
const ding = () => [660, 880, 1175].forEach((f, i) => tone(f, f * 1.01, 200, 'triangle', .06, i * .08));

// ---------------------------------------------------------------- the quilt
const P = 100, C = 94, S = .4;
let geo, W, H;
const xy = c => [geo.L + c % COLS * P, 4 + rowOf(c) * P];
const board = $('quilt');
function measure() {
  const wide = board.getBoundingClientRect().width > 560;
  geo = { wide, L: wide ? 116 : 4 };
  W = geo.L + COLS * P + 86; H = ROWS * P + 2;
  board.setAttribute('viewBox', `0 0 ${W} ${H}`);
}
function drawBase() { // row names on the left, the item of each row on the right: pale until you have it
  const wears = game.mine ? game.mine.wears : 0;
  $('gBase').innerHTML = FABRICS.map((_, i) => {
    const y = 4 + i * P, x = geo.L + COLS * P + 8;
    return (geo.wide ? `<text x="0" y="${y + 55}" font-size="24" fill="#5f6a96">${T.fabric[i]}</text>` : '')
      + `<g data-item="${i}" opacity="${has(wears, i) ? 1 : .22}"><title>${T.item[i]}</title>${icon(i, `x="${x}" y="${y + 9}" width="76" height="76"`)}</g>`;
  }).join('');
}
function drawPatches() {
  $('gPatch').innerHTML = game.own.map((_, c) => { const [x, y] = xy(c); return `<rect data-c="${c}" x="${x}" y="${y}" width="${C}" height="${C}" rx="12" fill="url(#f${rowOf(c)})"/>`; }).join('');
}
// The shape sits in the middle of a patch. Under your flea it moves to the corner, so you still see whose patch it is.
const spot = c => { const [x, y] = xy(c); return c === game.mine?.cell ? `translate(${x + 80} ${y + 80}) scale(.68)` : `translate(${x + 47} ${y + 47})`; };
function drawShapes() {
  const one = (key, c, plate = '') => `<g class="b" id="b${c}" transform="${spot(c)}">${plate}<g>${shape(key)}</g></g>`, me = game.mine?.cell;
  $('gBtn').innerHTML = game.own.map((key, c) => c === me ? '' : one(key, c)).join('');
  $('gSpot').innerHTML = game.mine ? one(game.own[me], me, '<circle r="29" fill="#fff"/>') : '';
}
function drawGo() {
  const f = game.asIf ? game.asIf() : game.mine, held = $('gGo').contains(document.activeElement) ? document.activeElement.dataset.c : null;
  const rank = c => (c === game.tip ? 2 : 0) + (f && gives(f, c, game.own[c]) ? 1 : 0); // new items and the hint are drawn last, on top of their neighbours
  $('gGo').innerHTML = game.reach().sort((a, b) => rank(a) - rank(b)).map(c => {
    const [x, y] = xy(c), item = f && gives(f, c, game.own[c]), w = item ? 6 : 2.5;
    return `<g class="go${item ? ' new' : ''}${c === game.tip ? ' tip' : ''}" role="button" tabindex="0" data-c="${c}" aria-label="${esc(T.aria(patchName(c), patchOf(game.own[c]), item ? T.item[rowOf(c)] : ''))}">`
      + `<rect class="fill" x="${x}" y="${y}" width="${C}" height="${C}" rx="12"/><rect x="${x + w / 2}" y="${y + w / 2}" width="${C - w}" height="${C - w}" rx="${12 - w / 2}" stroke="${item ? '#2f49d1' : D}" stroke-width="${w}"/></g>`;
  }).join('');
  const near = f ? new Set([f.cell, ...game.reach()]) : null; // everything you cannot reach right now steps back
  game.own.forEach((_, c) => { const far = !!near && near.size > 1 && !near.has(c); $('gPatch').children[c].classList.toggle('far', far); $('b' + c)?.classList.toggle('far', far); });
  $('gGo').classList.toggle('rest', !game.ready());
  if (held !== null) ($('gGo').querySelector(`[data-c="${held}"]`) || $('gGo').querySelector('.go') || $('newQuilt')).focus({ preventScroll: true }); // keyboard players keep their place
}
function drawMe(wears) {
  const f = game.mine, el = $('gMe');
  if (!f) { el.innerHTML = ''; return; }
  el.innerHTML = `<g class="arc"><g transform="translate(${game.left ? 94 : 0} -4) scale(${game.left ? -S : S} ${S})">${flea(f.dna, wears ?? f.wears, 'me')}</g></g>`;
  const [x, y] = xy(f.cell); el.style.transform = `translate(${x}px,${y}px)`;
}
// Other fleas are small and plain and sit in the top corner of a patch, several of them side by side.
const PLAIN = `<path fill="none" stroke-width="15" d="${LEGS}${SHIN}"/><path fill="none" stroke-width="7" d="${FEELERS[0]}"/><path d="${BODY}"/><path d="${THIGH}"/><circle cx="160" cy="97" r="36"/>`;
const plain = `<g id="mini" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="26" fill="#fff"><path fill="none" stroke-width="36" d="${LEGS}${SHIN}"/><path d="${BODY}"/><path d="${THIGH}"/><circle cx="160" cy="97" r="36"/></g><g stroke="#7f89b3" stroke-width="5" fill="#7f89b3">${PLAIN}</g></g>`;
function drawOthers() {
  const busy = {};
  $('gBots').innerHTML = game.fleas.filter(f => f !== game.mine && !f.hidden).slice(-60).map(f => {
    const n = busy[f.cell] = (busy[f.cell] || 0) + 1, [x, y] = xy(f.cell);
    return `<g id="o${f.key}" class="other" style="transform:translate(${x}px,${y}px)"><g class="arc"><g transform="translate(${54 - (n - 1) % 3 * 26} ${-8 + ((n - 1) / 3 | 0) * 22}) scale(.18)"><use href="#mini"/></g></g><title>${esc(f.name)}</title></g>`;
  }).join('');
}
function hop(el, from, to, ms, delay = 0) {
  if (calm.matches || from < 0 || from === to || !el) return;
  const [x0, y0] = xy(from), [x1, y1] = xy(to), up = 50 + Math.hypot(x1 - x0, y1 - y0) * .22, opt = { duration: ms, delay, fill: 'backwards' };
  el.animate([{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${x1}px,${y1}px)` }], opt);
  el.firstElementChild.animate([
    { transform: 'none' }, { transform: 'translateY(5px) scale(1.08,.86)', offset: .1, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: `translateY(${-up}px) scale(.95,1.07)`, offset: .52, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: 'translateY(3px) scale(1.12,.82)', offset: .92 }, { transform: 'none' }], opt);
}
function pop(c, old, delay) { // a patch is sold: the old shape fades away, the new one appears
  const el = $('b' + c);
  if (calm.matches || !el) return;
  const ghost = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  ghost.setAttribute('transform', spot(c)); ghost.innerHTML = `<g>${shape(old)}</g>`; $('gFx').append(ghost);
  const a = ghost.firstChild.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-34px)', opacity: 0 }], { duration: 420, delay, fill: 'both', easing: 'ease-in' });
  a.onfinish = a.oncancel = () => ghost.remove();
  el.lastElementChild.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 420, delay: delay + 260, fill: 'backwards' });
}
function rain() { // a light rain of shapes when the wardrobe is complete
  if (calm.matches) return;
  for (let i = 0; i < 24; i++) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), x = Math.random() * W; g.innerHTML = `<use href="#w${i % 10}"/>`; $('gFx').append(g);
    const a = g.animate([{ transform: `translate(${x}px,-60px)` }, { transform: `translate(${x + Math.random() * 160 - 80}px,${H + 60}px) rotate(${Math.random() * 720 - 360}deg)` }], { duration: 1500 + Math.random() * 1300, delay: Math.random() * 900, fill: 'both', easing: 'cubic-bezier(.4,.1,.9,.7)' });
    a.onfinish = a.oncancel = () => g.remove();
  }
}
// Redraws everything. was: how things looked before the move, to animate jumps and sales.
function draw(was) {
  const f = game.mine;
  drawBase(); drawPatches(); drawShapes(); drawGo(); drawOthers(); drawMe();
  if (was) {
    const jumped = f && was.cell !== undefined && was.cell !== f.cell;
    if (jumped) {
      boing(); drawMe(was.wears); hop($('gMe'), was.cell, f.cell, 430);
      setTimeout(() => { if (game.mine === f) { drawMe(); drawBase(); if (f.wears !== was.wears) ding(); } }, calm.matches ? 0 : 430);
    } else if (f && was.wears !== undefined && f.wears !== was.wears) ding();
    const late = jumped ? 380 : 0;
    game.fleas.forEach(o => { if (o !== f && was.at[o.key] !== undefined) hop($('o' + o.key), was.at[o.key], o.cell, 420, late); });
    was.own.forEach((old, c) => { if (old !== game.own[c]) pop(c, old, late + 80); });
    if (!calm.matches && jumped) for (const id of ['gGo', 'gSpot']) $(id).animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 760);
  }
  panel(); diary(); others();
}
const snap = () => ({ own: game.own.slice(), cell: game.mine?.cell, wears: game.mine?.wears, at: Object.fromEntries(game.fleas.map(f => [f.key, f.cell])), dress: Object.fromEntries(game.fleas.map(f => [f.key, f.wears])) });

// ---------------------------------------------------------------- the panel next to the quilt
let talk = () => '', face = '';
const say = fn => { talk = fn; $('msg').textContent = fn(); };
function panel() {
  const f = game.mine;
  $('portrait').hidden = !f;
  if (f) {
    const src = game.image || poster(f);
    if (src !== face) $('portrait').src = face = src; // setting the same picture again would make it blink
    $('portrait').alt = `${f.name}: ${T.item.filter((_, i) => has(f.wears, i)).join(', ')}`;
  }
  if (document.activeElement !== $('nick') || $('nick').readOnly) $('nick').value = f ? f.name : game.nick || ''; // never overwrite what is being typed
  $('nick').readOnly = !!f && !game.rename; $('nick').classList.toggle('quiet', !!f);
  $('count').textContent = f ? T.items(count(f.wears), ROWS) : '';
  $('day').textContent = game.title();
  $('msg').textContent = talk();
  game.controls();
}

// ---------------------------------------------------------------- the diary
let wholeDiary = false;
function diary() {
  const f = game.mine, W2 = T.diary, box = $('posts');
  let wears = 0, hops = 0; const said = {}; // phrases go round in a circle, so neighbouring entries never repeat
  const list = (f ? f.trail : []).map(s => {
    const r = rowOf(s.cell), had = has(wears, r);
    if (s.item) wears |= 1 << r;
    if (s.kind === 'jump') hops++;
    const kind = s.kind === 'born' ? 'born' : s.kind === 'wait' ? 'wait' : s.kind === 'ride' ? (s.item ? 'rideItem' : 'ride') : s.item ? 'item' : had ? 'have' : 'used';
    const pool = W2[kind], map = { place: patchName(s.cell), of: patchOf(s.wallet), it: T.item[r], a: T.anItem[r] };
    const when = game.solo ? (s.kind === 'ride' ? W2.night(s.day) : T.day(s.day)) : s.kind === 'ride' ? W2.moved : s.kind === 'born' ? W2.bornHead : W2.jump(hops);
    const head = s.item ? big(T.item[r]) : s.kind === 'wait' ? '' : patchName(s.cell);
    return { when: when + (head ? `: ${head}` : ''), time: s.time ? new Date(s.time * 1000).toLocaleString('en', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '', text: fill(pool[(said[kind] = (said[kind] ?? f.dna % 5) + 1) % pool.length], map), wears, s };
  }).reverse();
  box.innerHTML = list.slice(0, wholeDiary ? 999 : 3).map(p => `<li><svg class="dot" viewBox="0 0 94 94" aria-hidden="true"><path fill="url(#f${rowOf(p.s.cell)})" d="M0 0h94v94H0z"/>${p.s.item ? icon(rowOf(p.s.cell), 'x="11" y="11" width="72" height="72"') : ''}</svg><div><h3>${esc(p.when)}</h3>${p.time ? `<time>${esc(p.time)}</time>` : ''}<p>${esc(p.text)}</p></div></li>`).join('') || `<li class="soft" style="display:block">${W2.empty}</li>`;
  $('more').hidden = list.length <= 3; $('more').textContent = wholeDiary ? W2.less : W2.all;
}

// ---------------------------------------------------------------- all fleas, the best dressed first
const count = w => { let n = 0; for (; w; w &= w - 1) n++; return n; };
function others() {
  const list = [...game.fleas].sort((a, b) => count(b.wears) - count(a.wears) || (a.done || 1e9) - (b.done || 1e9) || a.jumps - b.jumps), at = list.indexOf(game.mine), top = list.slice(0, 8);
  if (at >= 8) top.push(game.mine);
  $('others').innerHTML = top.map(f => `<li${f === game.mine ? ' class="me"' : ''}><b>${esc(f === game.mine ? T.others.you(f.name) : f.name)}</b><span>${T.others.score(count(f.wears), f.done && game.solo ? T.days(f.done) : '')}</span></li>`).join('') || `<li class="soft">${T.others.none}</li>`;
}

// ---------------------------------------------------------------- the rules: three small scenes made of the same patches
function rulesArt() {
  const patch = (x, y, f, ring = 0) => `<rect x="${x}" y="${y}" width="80" height="80" rx="11" fill="url(#f${f})"/>${ring ? `<rect x="${x + ring / 2}" y="${y + ring / 2}" width="${80 - ring}" height="${80 - ring}" rx="${11 - ring / 2}" fill="none" stroke="${ring > 4 ? '#2f49d1' : D}" stroke-width="${ring}"/>` : ''}`;
  const mark = (x, y, w, s = .85) => `<g transform="translate(${x} ${y}) scale(${s})"><use href="#w${w}"/></g>`, bug = (x, y, dna, wears, id) => `<g transform="translate(${x} ${y}) scale(.34)">${flea(dna, wears, id)}</g>`;
  const arc = d => `<path d="${d}" fill="none" stroke="${D}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 8"/>`, box = s => `<svg viewBox="0 0 250 130" aria-hidden="true">${s}</svg>`;
  return [
    box(patch(0, 46, 2, 2.5) + patch(85, 46, 2) + patch(170, 46, 2, 2.5) + mark(40, 86, 8) + mark(210, 86, 4) + arc('M112 42C96 16 58 16 42 38') + arc('M138 42C154 16 192 16 208 38') + bug(85, 42, 0, 0, 'r1')),
    box(patch(0, 46, 4) + patch(170, 46, 3, 5) + mark(210, 86, 5) + arc('M44 40C80 4 170 4 208 38') + bug(0, 42, 5, 16, 'r2') + mark(66, 112, 5, .5)),
    box(patch(85, 46, 5) + bug(85, 42, 1, 32, 'r3') + mark(34, 86, 0) + mark(216, 86, 3) + arc('M56 86H78') + arc('M172 86H194')),
  ];
}
function rules() {
  const art = rulesArt();
  $('ruleList').innerHTML = T.rules.list.map(([h, p], i) => `<li>${art[i]}<h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('');
  $('ruleChain').textContent = withNet ? T.rules.chain : '';
}

// ---------------------------------------------------------------- practice: the whole game in the browser
const today = () => { const d = new Date(); return Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 29)) / 864e5)); };
const pet = store.get('pet') || { name: '', dna: Math.random() * 2 ** 32 >>> 0 };
const solo = {
  solo: true, rename: true, own: [], fleas: [], mine: null, left: false, tip: -1, lock: 0, par: 0,
  start(no) {
    const { own, starts } = makeQuilt(no);
    Object.assign(this, { no, day: 1, own, left: false, tip: -1, par: 0 });
    this.fleas = starts.map((_, i) => ({ ...newFlea(i ? '' : pet.name, i ? [357, 1186, 740][i - 1] : pet.dna), key: i }));
    this.fleas.forEach((f, i) => arrive(f, starts[i], own[starts[i]], 1, 'born'));
    this.mine = this.fleas[0]; this.names(); this.save();
  },
  names() { this.fleas.forEach((f, i) => { if (i) f.name = T.bots[i - 1]; }); if (!pet.name) this.mine.name = pet.name = NAMES[pet.dna % NAMES.length]; },
  load() {
    const s = store.get('solo');
    if (!s || !Array.isArray(s.own) || s.own.length !== CELLS || s.fleas?.length !== 4 || !s.fleas.every(f => f.trail?.length)) return false;
    Object.assign(this, { no: s.no, day: s.day, own: s.own, fleas: s.fleas, left: !!s.left });
    this.mine = this.fleas[0]; this.names(); if (this.mine.done) this.par = best(this.no, this.mine.trail[0].cell);
    return true;
  },
  save() { store.set('solo', { no: this.no, day: this.day, own: this.own, fleas: this.fleas, left: this.left }); store.set('pet', pet); },
  ready: () => true,
  reach() { return this.mine.done ? [] : moves(this.own, this.mine.cell); },
  title() { return T.day(this.day); },
  // What to say about the last move. It all comes from the diary, so it survives a reload.
  story() {
    const f = this.mine, jump = f.trail.findLast(s => s.kind !== 'ride'), night = f.trail.slice(f.trail.lastIndexOf(jump) + 1), r = rowOf(jump.cell); // night: rides after that jump
    if (f.done) {
      const fast = this.fleas.slice(1).filter(o => o.done && o.done < f.done).sort((a, b) => a.done - b.done)[0];
      return [T.done(T.days(f.done)), fast ? T.lost(fast.name, T.days(fast.done)) : T.first, this.par ? T.par(T.days(this.par)) : ''].join(' ');
    }
    const gift = night.filter(s => s.item), left = ROWS - count(f.wears) + gift.length;
    const what = jump.kind === 'born' ? T.born(f.name, patchOf(jump.wallet)) : jump.kind === 'wait' ? T.waited : jump.item ? T.got(T.item[r], left)
      : f.trail.some(s => s.item && rowOf(s.cell) === r && f.trail.indexOf(s) < f.trail.lastIndexOf(jump)) ? T.have(T.item[r]) : usedBy(jump.wallet);
    return night.length ? `${what} ${T.rode(patchOf(night.at(-1).wallet), gift.length ? T.item[rowOf(gift[0].cell)] : '')}` : what;
  },
  press(c) {
    if (Date.now() < this.lock) return;
    if (this.reach().includes(c)) return this.turn(c);
    say(() => T.look(patchName(c), patchOf(this.own[c])) + ' ' + (c === this.mine.cell ? T.here : this.mine.done ? '' : T.far)); flash(c);
  },
  turn(c) {
    const f = this.mine, was = snap();
    this.lock = Date.now() + (calm.matches ? 0 : 450); this.tip = -1;
    if (c >= 0) { if (c % COLS !== f.cell % COLS) this.left = c % COLS < f.cell % COLS; arrive(f, c, this.own[c], this.day, 'jump'); }
    else f.trail.push({ day: this.day, cell: f.cell, wallet: this.own[f.cell], kind: 'wait', item: false });
    this.fleas.forEach((o, i) => { if (!i) return; const t = botMove(this.own, o, rand(mix(this.no, 10 + i, this.day))); if (t >= 0) arrive(o, t, this.own[t], this.day, 'jump'); });
    if (!f.done) for (const [cell, w] of salesOn(this.no, this.day, this.own)) {
      this.own[cell] = w;
      this.fleas.forEach(o => { if (o.cell === cell && !o.done) arrive(o, cell, w, this.day, 'ride'); });
    }
    if (f.done) { this.par = best(this.no, f.trail[0].cell); setTimeout(rain, 500); }
    else this.day++;
    say(() => this.story()); this.save(); draw(was);
  },
  controls() {
    const over = !!this.mine.done;
    show('solo', true); show('chain', false);
    $('wait').hidden = $('hint').hidden = over; $('copy').hidden = !over;
  },
};
const show = (cls, on) => document.querySelectorAll('.for-' + cls).forEach(el => { el.hidden = !on; });
function flash(c) { document.querySelectorAll('.b.hot').forEach(b => b.classList.remove('hot')); if (c >= 0) game.own.forEach((k, i) => { if (k === game.own[c]) $('b' + i)?.classList.add('hot'); }); }
const play = no => { solo.start(no); say(() => solo.story()); if (game === solo) draw(); };

// ---------------------------------------------------------------- controls
board.addEventListener('click', e => { const g = e.target.closest('[data-c]'); if (g) game.press(+g.dataset.c); });
board.addEventListener('keydown', e => {
  const g = e.target.closest('.go');
  if (!g) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return game.press(+g.dataset.c); }
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!way) return;
  e.preventDefault();
  const [x, y] = xy(+g.dataset.c), all = [...$('gGo').children].map(el => { const [a, b] = xy(+el.dataset.c), along = (a - x) * way[0] + (b - y) * way[1], side = Math.abs((a - x) * way[1]) + Math.abs((b - y) * way[0]); return [along > 0 ? along + side * 2 : 1e9, el]; }).sort((a, b) => a[0] - b[0]);
  if (all[0]?.[0] < 1e9) all[0][1].focus();
});
board.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const g = e.target.closest('[data-c]'); flash(g ? +g.dataset.c : -1); } });
board.addEventListener('pointerleave', () => flash(-1));
$('wait').onclick = () => { if (Date.now() >= solo.lock) solo.turn(-1); };
$('hint').onclick = () => {
  const n = nearest(solo.own, solo.mine);
  solo.tip = n ? n[0] : -1; drawGo();
  say(() => n ? T.toItem(n[1], patchName(n[0])) : T.noWay);
};
$('again').onclick = () => play(solo.no);
$('newQuilt').onclick = () => play(1000 + (Math.random() * 9000 | 0));
$('nick').oninput = e => { if (game === solo) { pet.name = solo.mine.name = e.target.value.slice(0, 14); solo.save(); $('portrait').src = poster(solo.mine); } else game.nick = e.target.value; };
$('nick').onchange = e => { if (game === solo) { if (!e.target.value.trim()) { pet.name = ''; solo.names(); } solo.save(); draw(); } };
$('more').onclick = () => { wholeDiary = !wholeDiary; diary(); };
async function copy(text, el) { // el: the button that says Copied for a second
  try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  const old = el.textContent; el.textContent = T.copied; setTimeout(() => { if (el.textContent === T.copied) el.textContent = old; }, 1400);
}
$('copy').onclick = e => copy(T.share(T.days(solo.mine.done), T.days(solo.par), /^http/.test(location.protocol) ? location.origin + location.pathname : ''), e.currentTarget);
$('sound').onclick = () => { sound = !sound; store.set('sound', sound); words(); if (sound) boing(); };

// Put the words in place: data-t="path" gets a text, everything else is built from data.
function words() {
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = el.dataset.t.split('.').reduce((o, k) => o[k], T); });
  document.querySelectorAll('[data-a]').forEach(el => el.setAttribute('aria-label', el.dataset.a.split('.').reduce((o, k) => o[k], T)));
  $('sound').setAttribute('aria-pressed', sound);
  rules(); onWords();
}

$('defs').innerHTML = defs(FABRICS.map((_, i) => i)) + shapeDefs + plain;
game = solo;
measure(); words();
if (!solo.load()) solo.start(today());
say(() => solo.story()); draw();
let lastWidth = board.getBoundingClientRect().width;
const onSize = new ResizeObserver(() => { if (Math.abs(board.getBoundingClientRect().width - lastWidth) < 2) return; const was = geo.wide; lastWidth = board.getBoundingClientRect().width; measure(); if (geo.wide !== was) draw(); });
onSize.observe(board);
