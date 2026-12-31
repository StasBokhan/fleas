// The screen: one real NFT with a flea on it, the NFTs it can jump to, the wardrobe and the diary.
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('fleas.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('fleas.' + k, JSON.stringify(v)); } catch { /* the game works without storage too */ } },
};
let sound = store.get('sound') !== false, onWords = () => {}, game = null; // game is solo or chain, both have the same shape

// ---------------------------------------------------------------- words and links
const short = a => a.slice(0, 6) + '…' + a.slice(-4);
const who = a => game.wallet && a === game.wallet ? T.yours : short(a);
const place = key => `${COLLECTIONS[colOf(key)].name} #${numOf(key)}`;
const walletAt = key => world.wallets[ownerAt(world, key)];
const fill = (s, map) => s.replace(/\{(\w+)\}/g, (_, k) => map[k]);
const big = s => s[0].toUpperCase() + s.slice(1);
const link = (path, text) => `<a href="${INK.scan}/${path}" target="_blank" rel="noopener">${esc(text)}</a>`;
const nftLink = (key, text) => link(`token/${COLLECTIONS[colOf(key)].at}/instance/${numOf(key)}`, text);

// ---------------------------------------------------------------- pictures
const ICON = { shirt: '58 66 120 120', scarf: '95 84 98 98', balloon: '-11 -1 122 122', cape: '-3 49 148 148', boots: '88 158 78 78', hat: '103 -6 110 110', glasses: '113 48 88 88', suitcase: '149 146 76 76' };
const icon = i => `<svg class="icon" overflow="${i === 4 ? 'hidden' : 'visible'}" viewBox="${ICON[FABRICS[i].item]}" aria-hidden="true"><g stroke="${D}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${ITEMS[FABRICS[i].item]}</g></svg>`;
const bug = (f, id, attr = '') => `<svg ${attr} viewBox="0 0 240 225" overflow="visible" aria-hidden="true">${flea(f.dna, f.wears, id)}</svg>`;
const badge = i => `<i class="badge">${icon(i)}</i>`;
const pic = key => `<img alt="" data-nft="${key}">`;
// Puts the real picture and the real name into every empty frame on the page.
function paint() {
  document.querySelectorAll('img[data-nft]:not([src]):not(.none)').forEach(el => nft(+el.dataset.nft).then(n => { if (n.image && !el.src) { el.onerror = () => { el.removeAttribute('src'); el.classList.add('none'); }; el.src = n.image; } else if (!n.image) el.classList.add('none'); }));
  document.querySelectorAll('[data-name]').forEach(el => { const key = +el.dataset.name; nft(key).then(n => { if (!n.name) return; el.textContent = n.name; if (n.name === place(key)) el.nextElementSibling.firstChild.textContent = T.see; }); el.removeAttribute('data-name'); });
}
const put = (el, html) => { if (el.dataset.was === html) return; el.innerHTML = html; el.dataset.was = html; }; // the same picture again would make it blink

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

// ---------------------------------------------------------------- the stage
const SHOWN = 12, star = () => game.naming() ? null : game.mine; // the flea on the stage: nobody while you choose where to hatch
// The same wallet can hold hundreds of NFTs: show the useful ones first, at most three per collection.
function chooseMates(list, f) {
  const seen = {}, rank = k => (k === game.tip ? -2 : 0) - (f && gives(f, k, walletAt(k)) ? 1 : 0);
  return [...list].sort((a, b) => rank(a) - rank(b) || a - b).filter(k => (seen[colOf(k)] = (seen[colOf(k)] || 0) + 1) <= 3).slice(0, SHOWN);
}
const guests = key => game.fleas.filter(f => f !== star() && f.at === key && !f.hidden).slice(0, 2).map(f => bug(f, 'g' + f.id, 'class="guest"')).join('');
function card(key, f, cls = '') {
  if (key < 0) return `<div class="nft ${cls} nobody"><span class="pic"></span><span class="cap">${T.edge}</span></div>`;
  const i = colOf(key), item = f && gives(f, key, walletAt(key));
  return `<button class="nft ${cls}${item ? ' new' : ''}${key === game.tip ? ' tip' : ''}" data-key="${key}" aria-label="${esc(T.jumpTo(place(key), item ? T.item[i] : ''))}">`
    + `<span class="pic t${i}">${pic(key)}${item ? badge(i) : ''}${guests(key)}</span><span class="cap">${esc(COLLECTIONS[i].name)} <b>#${numOf(key)}</b></span></button>`;
}
function stage() {
  const at = game.at, f = game.asIf(), stageEl = $('stage');
  stageEl.classList.toggle('wait', !game.ready());
  if (!world.ready || at < 0) { put($('now'), `<div class="nft main"><span class="pic load"></span></div>`); put($('prev'), ''); put($('next'), ''); $('mates').hidden = true; return; }
  const m = moves(world, at, game.shut), w = walletAt(at), i = colOf(at), list = chooseMates(m.mates, f);
  put($('now'), `<div class="nft main"><span class="pic t${i}">${pic(at)}${guests(at)}</span>${star() ? bug(star(), 'me', 'id="me"') : ''}</div>`
    + `<div class="what"><h2 data-name="${at}">${esc(place(at))}</h2><p>${nftLink(at, place(at))}</p><p>${game.wallet && w === game.wallet ? T.livesYours : `${T.lives} ${link('address/' + w, short(w))}`}</p></div>`);
  put($('prev'), card(m.prev, f, 'side')); put($('next'), card(m.next, f, 'side'));
  $('mates').hidden = false;
  put($('held'), list.map(k => card(k, f)).join('')); $('held').hidden = !list.length;
  $('none').textContent = !m.mates.length ? T.matesNone : m.mates.length > list.length ? T.more(m.mates.length - list.length) : '';
  paint();
}
// The flea flies in an arc from the big picture to the one it jumps to.
async function fly(key) {
  boing();
  const me = $('me'), to = document.querySelector(`#stage [data-key="${key}"] .pic`);
  if (calm.matches || !me || !to) return;
  const a = me.getBoundingClientRect(), b = to.getBoundingClientRect(), s = Math.min(.7, b.width / a.width * .8), dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), up = 90 + Math.abs(dx) * .15;
  me.style.zIndex = 5; me.closest('#now').style.zIndex = 5;
  await me.animate([
    { transform: 'none' }, { transform: 'translateY(8px) scale(1.08,.86)', offset: .12, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { transform: `translate(${dx * .55}px,${dy * .4 - up}px) scale(${(1 + s) / 2})`, offset: .55, easing: 'cubic-bezier(.6,0,.8,.5)' }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }], { duration: 520, fill: 'forwards' }).finished.catch(() => {});
}
// On a phone the pressed NFT is often far down the page: bring the flea back into view.
const lookUp = () => { if ($('now').getBoundingClientRect().top < 0) $('stage').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); };
function rain() { // the wardrobe is complete
  if (calm.matches) return;
  for (let i = 0; i < 24; i++) {
    const el = document.createElement('div'); el.className = 'drop'; el.innerHTML = icon(i % 8); el.style.left = Math.random() * 96 + 'vw'; document.body.append(el);
    const a = el.animate([{ transform: 'translateY(-80px)' }, { transform: `translateY(105vh) rotate(${Math.random() * 720 - 360}deg)` }], { duration: 1600 + Math.random() * 1400, delay: Math.random() * 900, fill: 'both', easing: 'cubic-bezier(.4,.1,.9,.7)' });
    a.onfinish = a.oncancel = () => el.remove();
  }
}

// ---------------------------------------------------------------- the panel
function panel() {
  const f = star(), wears = f ? f.wears : 0, box = $('nick');
  if (document.activeElement !== box || box.readOnly) box.value = f ? f.name : game.nick || ''; // never overwrite what is being typed
  box.readOnly = !!f && !game.solo; box.classList.toggle('quiet', !!f); box.hidden = !f && !game.naming();
  $('stat').textContent = f ? `${T.items(count(wears))}, ${T.jumps(f.jumps)}` : '';
  put($('ward'), FABRICS.map((_, i) => `<li class="${wears >> i & 1 ? 'on' : ''}" title="${esc(`${big(T.item[i])}: ${COLLECTIONS[i].name}`)}">${icon(i)}</li>`).join(''));
  $('msg').textContent = game.tell();
  game.controls();
}
let wholeDiary = false;
function diary() {
  const f = game.mine, W = T.diary, said = {}; let wears = 0;
  const list = (f ? f.trail : []).map(s => {
    const i = colOf(s.key), had = wears >> i & 1; if (s.item) wears |= 1 << i;
    const kind = s.kind === 'born' ? 'born' : s.kind === 'ride' ? (s.item ? 'rideItem' : 'ride') : s.item ? 'item' : had ? 'have' : 'used', words = W[kind];
    const text = fill(words[(said[kind] = (said[kind] ?? f.dna % 5) + 1) % words.length], { p: place(s.key), a: T.anItem[i], it: T.item[i], w: big(who(s.wallet)) });
    return { ...s, i, text, when: s.time ? new Date(s.time * 1000).toLocaleString('en', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '' };
  }).reverse();
  put($('posts'), list.slice(0, wholeDiary ? 999 : 4).map(p => `<li><span class="pic t${p.i}">${pic(p.key)}${p.item ? badge(p.i) : ''}</span><div><h3>${nftLink(p.key, place(p.key))}</h3>${p.when ? `<time>${esc(p.when)}</time>` : ''}<p>${esc(p.text)}</p></div></li>`).join('') || `<li class="soft">${W.empty}</li>`);
  $('more').hidden = list.length <= 4; $('more').textContent = wholeDiary ? W.less : W.all;
}
function others() { // all fleas of the game, the best dressed first
  $('all').hidden = game.solo; if (game.solo) return;
  const list = [...game.fleas].sort((a, b) => count(b.wears) - count(a.wears) || a.jumps - b.jumps), top = list.slice(0, 8);
  if (game.mine && !top.includes(game.mine)) top.push(game.mine);
  put($('others'), top.map(f => `<li>${bug(f, 'l' + f.id)}<div><b>${esc(f === game.mine ? T.others.you(f.name) : f.name)}</b><small>${esc(T.others.on(place(f.at)))}</small></div><span>${T.items(count(f.wears))}</span></li>`).join('') || `<li class="soft">${T.others.none}</li>`);
}
function draw() { stage(); panel(); diary(); others(); paint(); }

// ---------------------------------------------------------------- try it: real NFTs, no wallet, no waiting
const pet = store.get('pet') || { name: '', dna: Math.random() * 2 ** 32 >>> 0 };
const now = () => Math.floor(Date.now() / 1000);
const dice = n => Math.floor(Math.random() * n);
function somewhere() { // a random living NFT
  for (let k = 0; k < 500; k++) { const col = dice(COLLECTIONS.length), key = keyOf(col, dice(world.own[col].length)); if (ownerAt(world, key)) return key; }
  return -1;
}
const solo = {
  solo: true, wallet: '', mine: null, at: -1, tip: -1, note: null, shut: new Set(), fleas: [], busy: false,
  start() {
    pet.dna = Math.random() * 2 ** 32 >>> 0; let key = -1;
    for (let k = 0; k < 40; k++) { key = somewhere(); const f = newFlea('', 0); arrive(f, key, walletAt(key), 'born'); const n = nearest(world, f); if (n && n.jumps <= 2) break; } // a start with something to do
    const f = newFlea(pet.name || NAMES[dice(NAMES.length)], pet.dna); arrive(f, key, walletAt(key), 'born', now()); this.take(f);
  },
  take(f) { this.mine = f; this.at = f.at; this.tip = -1; this.note = null; this.save(); if (game === this) draw(); },
  load() { // the flea stayed on a real NFT: maybe it was sold in the meantime
    const f = store.get('real');
    if (!f || !Array.isArray(f.trail) || !f.trail.length || !ownerAt(world, f.at)) return false;
    const w = walletAt(f.at), last = f.trail.at(-1);
    this.take(f);
    if (w !== last.wallet) { const item = arrive(f, f.at, w, 'ride', now()); this.note = () => T.rode(place(f.at), who(w), item ? T.item[colOf(f.at)] : ''); this.save(); if (game === this) draw(); }
    return true;
  },
  save() { store.set('real', this.mine); store.set('pet', pet); },
  ready() { return !this.busy; }, naming: () => false, asIf() { return this.mine; },
  tell() {
    if (!world.ready) return world.fail ? T.loadFail : T.loading;
    if (this.note) return this.note();
    const f = this.mine, s = f.trail.at(-1), i = colOf(s.key);
    if (f.wears === ALL) return T.done(f.jumps);
    if (s.kind === 'born') return T.born(f.name, place(s.key));
    return s.item ? T.got(T.item[i], 8 - count(f.wears)) : f.trail.some(x => x !== s && x.item && colOf(x.key) === i) ? T.have(T.item[i]) : T.used(who(s.wallet));
  },
  async pick(key) {
    if (this.busy) return;
    this.busy = true; await fly(key);
    const f = this.mine, item = arrive(f, key, walletAt(key), 'jump', now()), full = item && f.wears === ALL;
    this.busy = false; this.take(f); lookUp();
    if (item) ding();
    if (full) setTimeout(rain, 300);
    readAround(key).then(news => { if (news && game === this && this.at === key) draw(); }).catch(() => {});
  },
  controls() {
    show('solo', true); show('chain', false);
    const over = this.mine?.wears === ALL; $('hint').hidden = over || !world.ready; $('copy').hidden = !over; $('again').hidden = !world.ready;
  },
};
const show = (cls, on) => document.querySelectorAll('.for-' + cls).forEach(el => { el.hidden = !on; });
function hint() {
  const f = game.asIf(), n = f && nearest(world, f, game.shut);
  game.tip = n ? n.go : -1; game.note = () => n ? T.near(n.jumps, place(n.go), T.anItem[n.item]) : T.noWay; stage(); panel();
}

// ---------------------------------------------------------------- controls
$('stage').addEventListener('click', e => { const b = e.target.closest('[data-key]'); if (b) game.pick(+b.dataset.key); });
$('hint').onclick = hint;
$('again').onclick = () => solo.start();
$('copy').onclick = e => copy(T.share(solo.mine.jumps, /^http/.test(location.protocol) ? location.origin + location.pathname : ''), e.currentTarget);
$('nick').oninput = e => { if (game.solo) { pet.name = solo.mine.name = e.target.value.slice(0, 14); solo.save(); } else game.nick = e.target.value; };
$('nick').onchange = e => { if (game.solo && !e.target.value.trim()) { pet.name = ''; solo.mine.name = NAMES[0]; solo.save(); panel(); } };
$('more').onclick = () => { wholeDiary = !wholeDiary; diary(); paint(); };
$('sound').onclick = () => { sound = !sound; store.set('sound', sound); words(); if (sound) boing(); };
async function copy(text, el) { // el: the button that says Copied for a second
  try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
  const old = el.textContent; el.textContent = T.copied; setTimeout(() => { if (el.textContent === T.copied) el.textContent = old; }, 1400);
}
function words() {
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = el.dataset.t.split('.').reduce((o, k) => o[k], T); });
  document.querySelectorAll('[data-a]').forEach(el => el.setAttribute('aria-label', el.dataset.a.split('.').reduce((o, k) => o[k], T)));
  $('sound').setAttribute('aria-pressed', sound);
  put($('ruleList'), T.rules.list.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join(''));
  put($('cols'), COLLECTIONS.map((c, i) => `<li><a href="${INK.scan}/token/${c.at}" target="_blank" rel="noopener"><span class="pic t${i}">${pic(keyOf(i, 37))}${badge(i)}</span><b>${esc(c.name)}</b><small>${esc(big(T.item[i]))}</small></a></li>`).join(''));
  onWords();
}
{ // the fabrics as backgrounds: they show until the real picture is there
  $('defs').innerHTML = defs(FABRICS.map((_, i) => i));
  const css = FABRICS.map((f, i) => { const [, w, h] = /width="(\d+)" height="(\d+)"/.exec(f.tile); return `.t${i}{background:url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${f.tile}</defs><path fill="url(#f${i})" d="M0 0h${w}v${h}H0z"/></svg>`)}")}`; }).join('');
  const el = document.createElement('style'); el.textContent = css; document.head.append(el);
}
game = solo;
words(); draw();
async function begin() { // read the whole world, then let the flea in
  for (let k = 0; !world.ready; k++) {
    try { await readWorld(p => { $('bar').style.width = p * 100 + '%'; }); } catch (e) { console.warn(e); world.fail = true; panel(); await sleep(Math.min(15000, 2000 * (k + 1))); }
  }
  $('live').textContent = T.live(world.total); $('barBox').hidden = true;
  if (!solo.load()) solo.start();
  onWorld(); draw();
}
let onWorld = () => {};
