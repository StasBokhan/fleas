// The screen: quilt, flea, diary, circus. Rules come from rules.js, drawings from art.js, words from text.js.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
try { // One-time move from the first version of this page: keep the quilt and the records, give the flea an English name.
  if (!localStorage.getItem('fleas.pet')) for (const k of ['solo', 'best', 'sound', 'pet']) {
    const old = localStorage.getItem('blohi.' + k);
    if (old) localStorage.setItem('fleas.' + k, k === 'pet' ? old.replace(/"name":"[^"]*"/, '"name":""') : old);
  }
} catch { /* no storage, nothing to move */ }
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

// ---------------------------------------------------------------- buttons: every owner has a shape and a colour
const wavy = (n, r, d) => Array.from({ length: 60 }, (_, i) => { const a = i / 60 * 2 * Math.PI, q = r + d * Math.cos(n * a); return `${(q * Math.sin(a)).toFixed(1)} ${(-q * Math.cos(a)).toFixed(1)}`; }).join('L');
const poly = (n, r, r2 = r, turn = 0) => Array.from({ length: r2 === r ? n : n * 2 }, (_, i, k = r2 === r ? n : n * 2) => { const a = (i / k + turn) * 2 * Math.PI, q = i % 2 && r2 !== r ? r2 : r; return `${(q * Math.sin(a)).toFixed(1)} ${(-q * Math.cos(a)).toFixed(1)}`; }).join('L');
const BUTTONS = [
  ['#ffd23f', 'M0-23a23 23 0 1 0 .1 0z'], ['#2f7de0', 'M-14-21h28q7 0 7 7v28q0 7-7 7h-28q-7 0-7-7v-28q0-7 7-7z'], ['#ff8fc0', `M${wavy(6, 21, 5)}z`],
  ['#ff7a1a', 'M0-28 28 0 0 28-28 0z'], ['#e0223f', 'M0 25C-34 2-27-23-13-23-5-23 0-17 0-13 0-17 5-23 13-23 27-23 34 2 0 25z', -4], ['#ffffff', `M${poly(5, 29, 15)}z`],
  ['#18b7b2', 'M-9-26H9q9 0 9 9V17q0 9-9 9H-9q-9 0-9-9V-17q0-9 9-9z'], ['#57b947', `M${poly(6, 26)}z`], ['#a35be0', 'M0-26 28 21H-28z', 5], ['#3b2a33', 'M-9-26H9V-9H26V9H9V26H-9V9H-26V-9H-9z'],
];
const holes = (dark, y = 0) => `<path d="M-6 ${y}H6" stroke="${dark ? '#ffe9c4' : '#fff6e6'}" stroke-width="3.5"/><circle cx="-6.5" cy="${y}" r="3.6" fill="${D}"/><circle cx="6.5" cy="${y}" r="3.6" fill="${D}"/>`;
const buttonDefs = BUTTONS.map(([c, d, y], i) => `<g id="w${i}" stroke-linejoin="round"><path d="${d}" stroke="#fff6e6" stroke-width="13" fill="#fff6e6"/><path d="${d}" fill="${c}" stroke="${D}" stroke-width="5"/>${holes(i === 9, y)}</g>`).join('');
// A real wallet gets a wavy button: colour from the address, two characters of it inside.
const COINS = ['#ffd23f', '#7cc4ff', '#ff9ccb', '#ffa15c', '#9be08c', '#c9a6ff', '#ffffff'];
const button = key => key === null ? '' : typeof key === 'number' ? `<use href="#w${key}"/>`
  : `<g stroke-linejoin="round"><path d="M${wavy(9, 25, 2.6)}z" fill="${isMine(key) ? '#ffc928' : COINS[parseInt(key.slice(-6), 16) % 7]}" stroke="#fff6e6" stroke-width="13" paint-order="stroke"/><path d="M${wavy(9, 25, 2.6)}z" fill="none" stroke="${D}" stroke-width="5"/><text y="8" text-anchor="middle" class="knit" font-size="26" fill="${D}">${isMine(key) ? '★' : key.slice(2, 4)}</text></g>`;

const ICON = { shirt: '58 66 120 120', scarf: '95 84 98 98', balloon: '-11 -1 122 122', cape: '-3 49 148 148', boots: '88 158 78 78', hat: '103 -6 110 110', glasses: '113 48 88 88', suitcase: '149 146 76 76' };
const icon = (i, at = '') => `<svg ${at} overflow="${i === 4 ? 'hidden' : 'visible'}" viewBox="${ICON[FABRICS[i].item]}"><g stroke="${D}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${ITEMS[FABRICS[i].item]}</g></svg>`;

// The same picture the contract draws. A practice flea has no NFT number.
const poster = (f, wears = f.wears, cell = f.cell) => {
  const svg = picture({ id: f.id || 0, nick: esc(f.name), dna: f.dna, wears, col: rowOf(cell) });
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(f.id ? svg : svg.replace(' #0</text>', '</text>'));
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
const P = 100, S = .54;
let geo, W, H;
const xy = c => [geo.L + c % COLS * P, geo.F + geo.T + rowOf(c) * P];
const board = $('quilt');
function measure() {
  const wide = board.getBoundingClientRect().width > 600;
  geo = { wide, L: wide ? 184 : 24, T: 66, R: 116, B: 26, F: 18 };
  W = geo.L + COLS * P + geo.R; H = geo.F * 2 + geo.T + ROWS * P + geo.B;
  board.setAttribute('viewBox', `0 0 ${W} ${H}`);
}
const strands = y => { let d = ''; for (let x = 18; x < W - 12; x += 13) d += `M${x} ${y}v${geo.F + 4}`; return d; };
function drawBase() {
  const { L, T: top, F, wide } = geo, wears = game.mine ? game.mine.wears : 0;
  $('gBase').innerHTML = `<path d="${strands(0)}${strands(H - F - 4)}" stroke="#fff6e6" stroke-width="5" stroke-linecap="round"/>`
    + `<rect x="3" y="${F}" width="${W - 6}" height="${H - 2 * F}" rx="20" fill="#4b0d26"/>`
    + `<rect x="13" y="${F + 10}" width="${W - 26}" height="${H - 2 * F - 20}" rx="12" fill="none" stroke="#d3204a" stroke-width="5" stroke-dasharray="3 9" stroke-linecap="round"/>`
    + Array.from({ length: COLS }, (_, i) => `<text class="knit" x="${L + i * P + 48}" y="${F + top - 14}" text-anchor="middle" font-size="46" fill="#f6b0c3">${i + 1}</text>`).join('')
    + FABRICS.map((_, i) => {
      const y = F + top + i * P, on = has(wears, i), x = L + COLS * P + 8;
      return (wide ? `<text x="${L - 16}" y="${y + 58}" text-anchor="end" font-size="29" font-weight="600" fill="#f6b0c3">${T.fabric[i]}</text>` : '')
        + `<g data-item="${i}"><title>${T.item[i]}</title><rect x="${x}" y="${y + 3}" width="88" height="88" rx="12" fill="${on ? '#fff6e6' : 'none'}" stroke="${on ? '#ffc928' : '#a34a6c'}" stroke-width="5" ${on ? '' : 'stroke-dasharray="11 9"'} stroke-linecap="round"/>`
        + `<g opacity="${on ? 1 : .3}">${icon(i, `x="${x + 7}" y="${y + 10}" width="74" height="74"`)}</g></g>`;
    }).join('');
}
function drawPatches() {
  $('gPatch').innerHTML = game.own.map((_, c) => {
    const [x, y] = xy(c);
    return `<g data-c="${c}"><rect x="${x}" y="${y}" width="95" height="95" rx="7" fill="url(#f${rowOf(c)})"/><rect x="${x + 6}" y="${y + 6}" width="83" height="83" rx="4" fill="none" stroke="#fff6e6" stroke-width="3" stroke-dasharray="9 7" opacity=".8"/></g>`;
  }).join('');
}
function drawButtons() {
  $('gBtn').innerHTML = game.own.map((key, c) => { const [x, y] = xy(c); return `<g class="b" id="b${c}" transform="translate(${x + 61} ${y + 61}) scale(.93)">${button(key)}</g>`; }).join('');
}
function drawThread() {
  const f = game.mine, list = f ? f.trail.map(s => s.cell).filter((c, i, a) => c !== a[i - 1]).slice(f.done ? 0 : -5) : [];
  const d = list.map((c, i) => { const [x, y] = xy(c); return `${i ? 'L' : 'M'}${x + 40} ${y + 56}`; }).join('');
  $('gThread').innerHTML = d ? `<path d="${d}" stroke="${D}" stroke-width="11"/><path d="${d}" stroke="#fff6e6" stroke-width="5" stroke-dasharray="15 9"/>` : '';
}
function drawGo() {
  const f = game.asIf ? game.asIf() : game.mine, held = $('gGo').contains(document.activeElement) ? document.activeElement.dataset.c : null;
  const rank = c => (c === game.tip ? 2 : 0) + (f && gives(f, c, game.own[c]) ? 1 : 0); // new items and the hint are drawn last, on top of their neighbours
  $('gGo').innerHTML = game.reach().sort((a, b) => rank(a) - rank(b)).map(c => {
    const [x, y] = xy(c), item = f && gives(f, c, game.own[c]), r = `x="${x - 1}" y="${y - 1}" width="97" height="97" rx="9"`;
    return `<g class="go${item ? ' new' : ''}${c === game.tip ? ' tip' : ''}" role="button" tabindex="0" data-c="${c}" aria-label="${esc(T.aria(patchName(c), patchOf(game.own[c]), item ? T.item[rowOf(c)] : ''))}">`
      + `<rect ${r} fill="#fff" fill-opacity="0" stroke="${D}" stroke-width="15"/><rect ${r} fill="none" stroke="${item ? '#ffc928' : '#fff6e6'}" stroke-width="9"/><rect ${r} class="run" fill="none" stroke="${D}" stroke-width="3.5" stroke-dasharray="12 9"/></g>`;
  }).join('');
  $('gGo').classList.toggle('rest', !game.ready());
  if (held !== null) ($('gGo').querySelector(`[data-c="${held}"]`) || $('gGo').querySelector('.go') || $('newQuilt')).focus({ preventScroll: true }); // keyboard players keep their place
}
function drawMe(wears) {
  const f = game.mine, el = $('gMe');
  if (!f) { el.innerHTML = ''; return; }
  el.innerHTML = `<g class="arc"><g transform="translate(${game.left ? 108 : -26} -44) scale(${game.left ? -S : S} ${S})">${flea(f.dna, wears ?? f.wears, 'me')}</g></g>`;
  const [x, y] = xy(f.cell); el.style.transform = `translate(${x}px,${y}px)`;
}
// Other fleas are smaller and sit in the top corner of a patch, several of them side by side.
function drawOthers() {
  const busy = {};
  $('gBots').innerHTML = game.fleas.filter(f => f !== game.mine && !f.hidden).slice(-60).map(f => {
    const n = busy[f.cell] = (busy[f.cell] || 0) + 1, [x, y] = xy(f.cell);
    return `<g id="o${f.key}" class="other" style="transform:translate(${x}px,${y}px)"><g class="arc"><g transform="translate(${36 - (n - 1) % 3 * 26} ${-26 + ((n - 1) / 3 | 0) * 22}) scale(.27)">${flea(f.dna, f.wears, 'o' + f.key)}</g></g><title>${esc(f.name)}</title></g>`;
  }).join('');
}
function hop(el, from, to, ms, delay = 0) {
  if (calm.matches || from < 0 || from === to || !el) return;
  const [x0, y0] = xy(from), [x1, y1] = xy(to), up = 70 + Math.hypot(x1 - x0, y1 - y0) * .22, opt = { duration: ms, delay, fill: 'backwards' };
  el.animate([{ transform: `translate(${x0}px,${y0}px)` }, { transform: `translate(${x1}px,${y1}px)` }], opt);
  el.firstElementChild.animate([
    { transform: 'none' }, { transform: 'translateY(5px) scale(1.08,.86)', offset: .1, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: `translateY(${-up}px) scale(.95,1.07)`, offset: .52, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: 'translateY(3px) scale(1.12,.82)', offset: .92 }, { transform: 'none' }], opt);
}
function pop(c, old, delay) { // a patch is sold: the old button flies off, the new one is sewn on
  const el = $('b' + c);
  if (calm.matches || !el) return;
  const [x, y] = xy(c), ghost = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  ghost.setAttribute('transform', `translate(${x + 61} ${y + 61}) scale(.93)`); ghost.innerHTML = `<g>${button(old)}</g>`; $('gFx').append(ghost);
  const a = ghost.firstChild.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-46px) rotate(200deg) scale(.5)', opacity: 0 }], { duration: 420, delay, fill: 'both', easing: 'ease-in' });
  a.onfinish = a.oncancel = () => ghost.remove();
  el.firstElementChild.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 420, delay: delay + 260, fill: 'backwards' });
}
function rain() { // button rain when the wardrobe is complete
  if (calm.matches) return;
  for (let i = 0; i < 34; i++) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), x = Math.random() * W; g.innerHTML = `<use href="#w${i % 10}"/>`; $('gFx').append(g);
    const a = g.animate([{ transform: `translate(${x}px,-60px)` }, { transform: `translate(${x + Math.random() * 160 - 80}px,${H + 60}px) rotate(${Math.random() * 720 - 360}deg)` }], { duration: 1500 + Math.random() * 1300, delay: Math.random() * 900, fill: 'both', easing: 'cubic-bezier(.4,.1,.9,.7)' });
    a.onfinish = a.oncancel = () => g.remove();
  }
}
// Redraws everything. was: how things looked before the move, to animate jumps and sales.
function draw(was) {
  const f = game.mine;
  drawBase(); drawPatches(); drawButtons(); drawGo(); drawOthers(); drawThread(); drawMe();
  if (was) {
    const jumped = f && was.cell !== undefined && was.cell !== f.cell;
    if (jumped) {
      boing(); drawMe(was.wears); hop($('gMe'), was.cell, f.cell, 430);
      setTimeout(() => { if (game.mine === f) { drawMe(); drawBase(); if (f.wears !== was.wears) ding(); } }, calm.matches ? 0 : 430);
    } else if (f && was.wears !== undefined && f.wears !== was.wears) ding();
    const late = jumped ? 380 : 0;
    game.fleas.forEach(o => { if (o !== f && was.at[o.key] !== undefined) hop($('o' + o.key), was.at[o.key], o.cell, 420, late); });
    was.own.forEach((old, c) => { if (old !== game.own[c]) pop(c, old, late + 80); });
    if (!calm.matches && jumped) $('gGo').animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 760);
  }
  panel(); diary(); circus();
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
  $('nick').readOnly = !!f && !game.rename;
  $('count').textContent = f ? T.items(count(f.wears), ROWS) : '';
  $('day').textContent = game.title();
  $('msg').textContent = talk();
  $('under').textContent = game.under();
  game.controls();
}

// ---------------------------------------------------------------- the diary
let wholeDiary = false;
function diary() {
  const f = game.mine, W2 = T.diary, box = $('posts');
  $('by').textContent = f ? W2.by(f.name) : W2.empty;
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
  box.innerHTML = list.slice(0, wholeDiary ? 999 : 5).map(p => `<li><svg class="dot" viewBox="-34 -34 68 68" aria-hidden="true">${button(p.s.wallet)}</svg><img alt="" loading="lazy" src="${poster(f, p.wears, p.s.cell)}"><div><h3>${esc(p.when)}</h3>${p.time ? `<time>${esc(p.time)}</time>` : ''}<p>${esc(p.text)}</p></div></li>`).join('');
  $('more').hidden = list.length <= 5; $('more').textContent = wholeDiary ? W2.less : W2.all;
}

// ---------------------------------------------------------------- the circus
const count = w => { let n = 0; for (; w; w &= w - 1) n++; return n; };
function circus() {
  const list = [...game.fleas].sort((a, b) => count(b.wears) - count(a.wears) || (a.done || 1e9) - (b.done || 1e9) || a.jumps - b.jumps), top = list.slice(0, 4), rest = list.slice(4, 40);
  // like in a real circus, the best one stands near the middle
  const order = top.length > 2 ? [top[2], top[0], top[1], top[3]].filter(Boolean) : top;
  $('ring').innerHTML = order.map(f => {
    const n = count(f.wears), me = f === game.mine;
    return `<li${me ? ' class="me"' : ''}><svg viewBox="0 -4 240 226" aria-hidden="true">${flea(f.dna, f.wears, 'c' + f.key)}</svg><div class="box" style="height:${46 + n * 13}px"><b class="knit">${n}</b></div><strong>${esc(f.name)}</strong><span>${esc(me ? T.circus.you : f.done && game.solo ? T.circus.done(T.days(f.done)) : f.owner ? short(f.owner) : '')}</span></li>`;
  }).join('') || `<li class="none">${T.circus.none}</li>`;
  $('rest').innerHTML = rest.map(f => `<li><b class="knit">${count(f.wears)}</b> ${esc(f.name)}</li>`).join('');
  $('ringNote').textContent = T.circus.lead + (game.solo ? ' ' + T.circus.solo : '');
}

// ---------------------------------------------------------------- the rules: four scenes made of the same patches
function rulesArt() {
  const patch = (x, y, f) => `<rect x="${x}" y="${y}" width="95" height="95" rx="7" fill="url(#f${f})" stroke="${D}" stroke-width="5"/><rect x="${x + 7}" y="${y + 7}" width="81" height="81" rx="4" fill="none" stroke="#fff6e6" stroke-width="3" stroke-dasharray="9 7"/>`;
  const btn = (x, y, w, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><use href="#w${w}"/></g>`;
  const bug = (x, y, dna, wears, id, s = .5, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${flea(dna, wears, id)}</g>`;
  const arc = d => `<path d="${d}" fill="none" stroke="${D}" stroke-width="12" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff6e6" stroke-width="5.5" stroke-dasharray="13 9"/>`;
  const box = s => `<svg viewBox="0 0 320 190" aria-hidden="true">${s}</svg>`;
  return [
    box(patch(12, 82, 2) + patch(113, 82, 2) + patch(214, 82, 2) + arc('M140 74C120 30 80 34 62 74') + arc('M180 74C200 30 240 34 258 74') + bug(104, 48, 0, 0, 'r1')),
    box(patch(20, 82, 4) + patch(205, 82, 7) + btn(78, 142, 4) + btn(263, 142, 4) + arc('M80 70C120 14 200 14 240 70') + bug(8, 34, 3, 16, 'r2', .46)),
    box(patch(20, 70, 3) + `<g transform="translate(196 8) rotate(8)">${icon(3, 'width="112" height="112"')}</g>` + arc('M118 92C140 60 160 52 190 58') + bug(160, 86, 1, 8, 'r3', .44) + btn(80, 130, 8)),
    box(patch(112, 84, 1) + btn(46, 128, 5) + btn(274, 128, 2) + arc('M74 100C90 50 220 50 246 98') + bug(100, 44, 6, 2, 'r4', .5)),
  ];
}
function rules() {
  const art = rulesArt();
  $('ruleList').innerHTML = T.rules.list.map(([h, p], i) => `<li>${art[i]}<h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('');
  $('ruleChain').textContent = T.rules.chain + (withNet ? ' ' + T.rules.gift : '');
}

// ---------------------------------------------------------------- practice: the whole game in the browser
const today = () => { const d = new Date(); return Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 29)) / 864e5)); };
const pet = store.get('pet') || { name: '', dna: Math.random() * 2 ** 32 >>> 0 };
const solo = {
  solo: true, rename: true, own: [], fleas: [], mine: null, sold: [], left: false, tip: -1, lock: 0, par: 0,
  start(no) {
    const { own, starts } = makeQuilt(no);
    Object.assign(this, { no, day: 1, own, sold: [], left: false, tip: -1, par: 0 });
    this.fleas = starts.map((_, i) => ({ ...newFlea(i ? '' : pet.name, i ? [357, 1186, 740][i - 1] : pet.dna), key: i }));
    this.fleas.forEach((f, i) => arrive(f, starts[i], own[starts[i]], 1, 'born'));
    this.mine = this.fleas[0]; this.names(); this.save();
  },
  names() { this.fleas.forEach((f, i) => { if (i) f.name = T.bots[i - 1]; }); if (!pet.name) this.mine.name = pet.name = NAMES[pet.dna % NAMES.length]; },
  load() {
    const s = store.get('solo');
    if (!s || !Array.isArray(s.own) || s.own.length !== CELLS || s.fleas?.length !== 4 || !s.fleas.every(f => f.trail?.length)) return false;
    Object.assign(this, { no: s.no, day: s.day, own: s.own, fleas: s.fleas, sold: s.sold || [], left: !!s.left });
    this.mine = this.fleas[0]; this.names(); if (this.mine.done) this.par = best(this.no, this.mine.trail[0].cell);
    return true;
  },
  save() { store.set('solo', { no: this.no, day: this.day, own: this.own, fleas: this.fleas, sold: this.sold, left: this.left }); store.set('pet', pet); },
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
  under() {
    if (this.mine.done) return '';
    const sold = this.sold.filter(([c], i, a) => !a.slice(i + 1).some(x => x[0] === c)).map(([c, , w]) => T.soldOne(patchName(c), whoIs(w)));
    const ready = this.fleas.slice(1).filter(o => o.done && o.done === this.day - 1).map(o => T.botDone(o.name)); // someone is ahead: worth knowing
    return [sold.length ? T.sold(sold) : '', ...ready].filter(Boolean).join(' ');
  },
  press(c) {
    if (Date.now() < this.lock) return;
    if (this.reach().includes(c)) return this.turn(c);
    say(() => T.look(patchName(c), patchOf(this.own[c])) + ' ' + (c === this.mine.cell ? T.here : this.mine.done ? '' : T.far)); flash(c);
  },
  turn(c) {
    const f = this.mine, was = snap(), night = [];
    this.lock = Date.now() + (calm.matches ? 0 : 450); this.tip = -1;
    if (c >= 0) { if (c % COLS !== f.cell % COLS) this.left = c % COLS < f.cell % COLS; arrive(f, c, this.own[c], this.day, 'jump'); }
    else f.trail.push({ day: this.day, cell: f.cell, wallet: this.own[f.cell], kind: 'wait', item: false });
    this.fleas.forEach((o, i) => { if (!i) return; const t = botMove(this.own, o, rand(mix(this.no, 10 + i, this.day))); if (t >= 0) arrive(o, t, this.own[t], this.day, 'jump'); });
    if (!f.done) for (const [cell, w] of salesOn(this.no, this.day, this.own)) {
      night.push([cell, this.own[cell], w]); this.own[cell] = w;
      this.fleas.forEach(o => { if (o.cell === cell && !o.done) arrive(o, cell, w, this.day, 'ride'); });
    }
    this.sold = night;
    if (f.done) { this.par = best(this.no, f.trail[0].cell); const b = store.get('best') || {}; b[this.no] = Math.min(b[this.no] || 999, f.done); store.set('best', b); setTimeout(rain, 500); }
    else this.day++;
    say(() => this.story()); this.save(); draw(was);
  },
  controls() {
    const over = !!this.mine.done, rec = (store.get('best') || {})[this.no];
    show('solo', true); show('chain', false);
    $('wait').hidden = $('hint').hidden = over; $('copy').hidden = !over; $('newQuilt').className = over ? 'btn' : 'btn alt';
    if (document.activeElement !== $('no')) $('no').value = this.no;
    $('today').hidden = this.no === today(); $('record').textContent = rec ? T.best(T.days(rec)) : '';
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
$('today').onclick = () => play(today());
$('no').onchange = e => { const n = Math.round(+e.target.value); if (n >= 1 && n <= 99999 && n !== solo.no) play(n); else e.target.value = solo.no; };
$('nick').oninput = e => { if (game === solo) { pet.name = solo.mine.name = e.target.value.slice(0, 14); solo.save(); $('portrait').src = poster(solo.mine); } else game.nick = e.target.value; };
$('nick').onchange = e => { if (game === solo) { if (!e.target.value.trim()) { pet.name = ''; solo.names(); } solo.save(); draw(); } };
$('newLook').onclick = () => { pet.dna = solo.mine.dna = Math.random() * 2 ** 32 >>> 0; solo.save(); draw(); };
$('more').onclick = () => { wholeDiary = !wholeDiary; diary(); };
async function copy(text, el) { // el: the button that says Copied for a second
  try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  const old = el.textContent; el.textContent = T.copied; setTimeout(() => { if (el.textContent === T.copied) el.textContent = old; }, 1400);
}
$('copy').onclick = e => copy(T.share(solo.no, T.days(solo.mine.done), T.days(solo.par)), e.currentTarget);
$('sound').onclick = () => { sound = !sound; store.set('sound', sound); words(); if (sound) boing(); };

// Put the words in place: data-t="path" gets a text, everything else is built from data.
function words() {
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = el.dataset.t.split('.').reduce((o, k) => o[k], T); });
  document.querySelectorAll('[data-a]').forEach(el => el.setAttribute('aria-label', el.dataset.a.split('.').reduce((o, k) => o[k], T)));
  $('sound').setAttribute('aria-pressed', sound);
  rules(); onWords();
}

$('defs').innerHTML = defs(FABRICS.map((_, i) => i)) + buttonDefs;
{ // bunting over the circus
  const sag = x => 6 + 20 * Math.abs(Math.sin(x / 310 * Math.PI)), line = Array.from({ length: 63 }, (_, i) => `${i * 20} ${sag(i * 20).toFixed(1)}`).join('L');
  let s = '';
  for (let i = 0; i < 20; i++) { const x = 8 + i * 62; s += `<path d="M${x} ${sag(x).toFixed(1)}L${x + 46} ${sag(x + 46).toFixed(1)} ${x + 23} ${(sag(x + 23) + 44).toFixed(1)}z" fill="url(#f${i % 8})" stroke="${D}" stroke-width="4" stroke-linejoin="round"/>`; }
  $('flags').innerHTML = s + `<path d="M${line}" fill="none" stroke="#fff6e6" stroke-width="5"/>`;
}
game = solo;
measure(); words();
if (!solo.load()) solo.start(today());
say(() => solo.story()); draw();
let lastWidth = board.getBoundingClientRect().width;
const onSize = new ResizeObserver(() => { if (Math.abs(board.getBoundingClientRect().width - lastWidth) < 2) return; const was = geo.wide; lastWidth = board.getBoundingClientRect().width; measure(); if (geo.wide !== was) draw(); });
onSize.observe(board);
