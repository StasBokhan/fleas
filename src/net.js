// The game on Ink: here the flea is an NFT itself and every jump is a transaction. The wallet only signs what you do.
const GAME = ''; // the address of your game: put it here and the site opens it by itself
const isAddress = a => /^0x[0-9a-fA-F]{40}$/.test(a);
class Plain extends Error {} // an error with words that can be shown as they are
const text32 = s => bytes(s).padEnd(64, '0');
const pack = (fn, ...args) => DATA.fn[fn] + args.map(a => typeof a === 'string' && a.length === 64 ? a : word(a)).join('');
const ask = (to, fn, ...args) => rpc('eth_call', [{ to, data: pack(fn, ...args) }, 'latest']).then(slots);

// ---------------------------------------------------------------- wallets
const announced = []; // wallets that introduced themselves (EIP-6963)
addEventListener('eip6963:announceProvider', e => { if (!announced.some(w => w.info.uuid === e.detail.info.uuid)) announced.push(e.detail); });
dispatchEvent(new Event('eip6963:requestAnnounce'));
const wallets = () => announced.length ? announced : window.ethereum ? [{ info: { name: 'Wallet', rdns: 'window' }, provider: window.ethereum }] : [];

const chain = {
  solo: false, address: '', wallet: '', provider: null, balance: null, info: null, boss: '', fleas: [], all: [], mine: null, view: -1, tip: -1, nick: '',
  shut: new Set(), doors: new Map(), status: 'none', mode: 'play', busy: '', note: null, choosing: null, picked: 0, skew: 0,

  get at() { return this.mine && this.mode === 'play' ? this.mine.at : this.view; },
  now() { return Date.now() / 1000 + this.skew; },
  restLeft() { return this.mine ? Math.max(0, Math.ceil(this.mine.readyAt + 1 - this.now())) : 0; },
  playing() { return this.status === 'ok' && !!this.wallet && !!this.mine && this.mode === 'play'; },
  naming() { return this.status === 'ok' && !!this.wallet && (!this.mine || this.mode === 'hatch'); },
  ready() { return !this.busy && (!this.playing() || this.restLeft() === 0); },
  isGift() { return !!this.info?.gift; },
  // The NFT may have been sold under the flea. The contract counts that ride at the next jump, the yellow frames know it already.
  asIf() {
    const f = this.mine;
    if (!f || this.mode !== 'play') return this.naming() ? newFlea('', 0) : null;
    const v = { ...f, used: [...f.used] }, w = walletAt(f.at);
    if (w !== ZERO && w !== f.trail.at(-1)?.wallet && !this.shut.has(ownerAt(world, f.at)) && gives(v, f.at, w)) { v.wears |= 1 << colOf(f.at); v.used.push(w); }
    return v;
  },

  // ------------------------------------------------ reading
  refresh() { // one read at a time: whoever asks during a read waits for a fresh round
    if (!this.address) return Promise.resolve();
    this.again = true;
    return this.running ??= (async () => { while (this.again && this.address) { this.again = false; await this.read(); } })().finally(() => { this.running = null; });
  },
  async until(test) { for (let i = 0; i < 12; i++) { await this.refresh(); if (test()) return true; await sleep(500); } return false; }, // a node can be a block behind
  async read() {
    const address = this.address, wallet = this.wallet, stale = () => address !== this.address || wallet !== this.wallet;
    try {
      const [inf, cards, money, list, boss] = await Promise.all([
        ask(address, 'info', wallet || ZERO), ask(address, 'cards', 1, 1000), wallet ? rpc('eth_getBalance', [wallet, 'latest']) : null,
        this.boss ? null : ask(address, 'allCollections'), this.boss ? null : ask(address, 'owner')]);
      if (inf.length < 11 || list && COLLECTIONS.some((c, i) => !list[2 + i] || adr(list[2 + i]) !== c.at)) throw Object.assign(Error('not a game'), { alien: true });
      const n = num(cards[1]), fleas = [];
      for (let i = 0; i < n; i++) {
        const w = cards.slice(2 + i * 11, 13 + i * 11), col = num(w[5]);
        if (col < COLLECTIONS.length) fleas.push({ id: num(w[0]), owner: adr(w[1]), host: adr(w[2]), name: textOf(w[3]).replace(/\0+$/, ''), dna: num(w[4]), at: keyOf(col, num(w[6])), wears: num(w[7]) & ALL, jumps: num(w[8]), rides: num(w[9]), readyAt: num(w[10]), used: [], trail: [] });
      }
      const all = wallet ? fleas.filter(f => f.owner === wallet) : [], me = all.find(f => f.id === this.picked) || all.at(-1) || null;
      const [trail] = await Promise.all([me ? ask(address, 'trailOf', me.id) : [], world.ready && (me || this.view >= 0) ? readAround(me && this.mode === 'play' ? me.at : this.view >= 0 ? this.view : me.at) : null]);
      if (stale()) { this.again = true; return; }
      if (me) for (let i = 2; i + 5 <= trail.length; i += 5) {
        const kind = num(trail[i + 4]), host = adr(trail[i]), item = !!(kind & 1);
        if (item) me.used.push(host);
        me.trail.push({ wallet: host, key: keyOf(num(trail[i + 1]), num(trail[i + 2])), time: num(trail[i + 3]), kind: kind & 4 ? 'born' : kind & 2 ? 'ride' : 'jump', item });
      }
      const old = this.mine;
      if (boss) this.boss = adr(boss[0]);
      const names = ['time', 'wait', 'price', 'collections', 'total', 'sold', 'maxSold', 'gifted', 'maxGifted', 'gift', 'closed'];
      this.info = Object.fromEntries(names.map((k, i) => [k, num(inf[i])]));
      if (old && me && old.id === me.id && old.at !== me.at) this.tip = -1;
      Object.assign(this, { fleas, all, mine: me, picked: me ? me.id : this.picked, status: 'ok', skew: this.info.time - Date.now() / 1000 });
      if (money !== null) this.balance = BigInt(money);
      if (!me && this.view < 0) this.look();
      await this.knock();
      if (stale()) { this.again = true; return; }
      if (game === this && !this.flying) draw();
      setup();
    } catch (e) {
      if (stale()) { this.again = true; return; }
      if (e.alien || e.final) this.status = 'bad'; else { console.warn(e); if (this.status !== 'ok') this.status = 'fail'; }
      if (game === this) panel();
      setup();
    }
  },
  // Some wallets keep fleas out. Ask about the ones in sight.
  async knock() {
    if (!world.ready || this.at < 0) return;
    const col = colOf(this.at), list = new Set([walletAt(this.at), ...this.fleas.map(f => f.host)]);
    for (let i = -GAP - 1; i <= GAP + 1; i++) { const n = numOf(this.at) + i; if (n >= 0) list.add(world.wallets[world.own[col][n] || 0]); }
    const fresh = Date.now() - 60000, todo = [...list].filter(a => a !== ZERO && !((this.doors.get(a)?.[1] || 0) > fresh));
    if (todo.length) { const r = await ask(this.address, 'doors', 32, todo.length, ...todo); todo.forEach((a, i) => this.doors.set(a, [num(r[2 + i]) === 1, Date.now()])); }
    this.shut = new Set([...this.doors].filter(([, v]) => v[0]).map(([a]) => world.index.get(a)).filter(Boolean));
    this.fleas.forEach(f => { f.hidden = !!this.doors.get(f.host)?.[0]; }); // whoever keeps fleas out does not see them on their NFTs
  },
  look() { // where to hatch: your own NFT if you have one, otherwise a random one
    if (!world.ready) return;
    const own = this.wallet && world.held.get(world.index.get(this.wallet)) || [];
    this.view = own.length && (this.view < 0 || !own.includes(this.view)) ? own[dice(own.length)] : somewhere();
  },

  // ------------------------------------------------ signing and sending
  async send(to, data, value = 0) {
    await this.rightNet();
    this.phase('sign');
    const price = BigInt(await rpc('eth_gasPrice')), tx = { from: this.wallet, data, value: '0x' + BigInt(value).toString(16) };
    if (to) tx.to = to;
    const gas = BigInt(await rpc('eth_estimateGas', [tx])) * 6n / 5n, fee = price * 2n + 1n; // some headroom, the network never takes more than it needs
    // On top of gas Ink charges a little for space on Ethereum: ask the built-in contract for the upper bound.
    const space = BigInt(await rpc('eth_call', [{ to: '0x420000000000000000000000000000000000000F', data: '0xf1c7a58b' + word(data.length / 2 + 120) }, 'latest']).catch(() => 0) || 0);
    this.balance = BigInt(await rpc('eth_getBalance', [this.wallet, 'latest']));
    if (this.balance < gas * fee + space + BigInt(value)) throw new Plain(T.net.noMoney);
    const hash = await this.provider.request({ method: 'eth_sendTransaction', params: [{ ...tx, chainId: INK.hex, gas: '0x' + gas.toString(16), maxFeePerGas: '0x' + fee.toString(16), maxPriorityFeePerGas: '0x' + price.toString(16) }] });
    this.phase('sent');
    for (let i = 0; i < 90; i++) {
      const r = await rpc('eth_getTransactionReceipt', [hash]).catch(() => null);
      if (r) { if (Number(r.status) !== 1) throw new Plain(T.net.failed); return r; }
      await sleep(i < 10 ? 700 : 1500);
    }
    throw new Plain(T.net.slow);
  },
  phase(k) { this.busy = k; if (game === this) { panel(); $('stage').classList.toggle('wait', !this.ready()); } setup(); },
  async act(run) { // one action at a time
    if (this.busy) return;
    this.note = null; this.phase('sign');
    try { await run(); } catch (e) { const m = human(e).message; this.busy = ''; this.note = () => m; if (game === this) panel(); setup(); await this.refresh(); this.note = () => m; }
    this.busy = ''; if (game === this) draw(); setup();
  },
  async rightNet() {
    const p = this.provider, at = async () => Number(await p.request({ method: 'eth_chainId' }));
    if (await at() === INK.id) return;
    try { await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: INK.hex }] }); }
    catch (e) {
      if (refused(e)) throw e;
      try { await p.request({ method: 'wallet_addEthereumChain', params: [{ chainId: INK.hex, chainName: INK.name, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: INK.rpc, blockExplorerUrls: [INK.scan] }] }); }
      catch (e2) { throw refused(e2) ? e2 : new Plain(T.net.noChain); }
    }
    for (let i = 0; i < 6; i++) { if (await at() === INK.id) return; await sleep(400); } // some wallets need a moment
    throw new Plain(T.net.wrongNet);
  },
  async connect(w, quiet) {
    try {
      const list = await w.provider.request({ method: quiet ? 'eth_accounts' : 'eth_requestAccounts' });
      if (!list?.length) return;
      if (this.provider !== w.provider) {
        w.provider.on?.('accountsChanged', a => { if (this.provider === w.provider) this.login(a[0] || ''); });
        this.provider = w.provider;
      }
      store.set('wallet', w.info.rdns); this.login(list[0]);
      if (!quiet) await this.rightNet();
    } catch (e) { const m = human(e).message; this.note = () => m; if (game === this) panel(); setup(m); }
  },
  login(a) {
    Object.assign(this, { wallet: a.toLowerCase(), mine: null, all: [], balance: null, mode: 'play', note: null, choosing: null, picked: 0, view: -1, tip: -1 });
    if (!a) store.set('wallet', '');
    if (this.status === 'ok') this.look();
    if (game === this) draw();
    setup();
    if (this.address) this.refresh();
  },
  open(a) {
    Object.assign(this, { address: a.toLowerCase(), boss: '', fleas: [], all: [], mine: null, status: a ? 'load' : 'none', note: null, mode: 'play', info: null, picked: 0, view: -1, tip: -1, shut: new Set(), doors: new Map() });
    setup();
    return this.refresh();
  },

  // ------------------------------------------------ moves
  pick(key) {
    if (this.status !== 'ok' || this.busy) return;
    if (!this.playing()) { this.view = key; this.note = null; draw(); $('now').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); this.refresh(); return; } // before hatching you just look around
    if (!this.ready()) { this.note = null; return panel(); }
    this.jump(key);
  },
  hatch() {
    const name = ($('nick').value || this.nick).trim(), free = this.isGift(), had = this.all.length, key = this.view;
    if (!name || [...name].length > 14 || bytes(name).length > 32 || /["\\<>&\x00-\x1f\x7f]/.test(name)) { this.note = () => T.net.err.BadNick; return panel(); }
    $('nick').blur(); // phones keep the keyboard open otherwise
    this.act(async () => {
      await this.send(this.address, pack(free ? 'hatchFree' : 'hatch', text32(name), colOf(key), numOf(key)), free ? 0 : this.info.price);
      this.picked = 0; this.mode = 'play'; await this.until(() => this.all.length > had);
      this.nick = ''; this.note = () => T.net.hatched(name); ding();
    });
  },
  jump(key) {
    const f = this.mine, before = f.trail.length;
    this.act(async () => {
      try { await this.send(this.address, pack('jump', f.id, colOf(key), numOf(key))); }
      catch (e) { readAround(f.at).then(() => readAround(key)).then(() => { if (game === this) draw(); }).catch(() => {}); throw e; } // maybe it has just been sold
      this.flying = fly(key);
      try { await this.until(() => this.mine?.id !== f.id || this.mine.trail.length > before); await this.flying; } finally { this.flying = null; }
      if (this.mine?.id !== f.id) return;
      const news = this.mine.trail.slice(before), rode = news.find(s => s.kind === 'ride'), j = news.findLast(s => s.kind === 'jump');
      if (!j) return;
      const i = colOf(j.key), wears = this.mine.wears, had = f.wears >> i & 1 || !!rode?.item && colOf(rode.key) === i;
      if (j.item) ding();
      lookUp();
      this.note = () => [rode ? T.rode(place(rode.key), who(rode.wallet), rode.item ? T.item[colOf(rode.key)] : '') : '', j.item ? (wears === ALL ? T.net.full : T.got(T.item[i], 8 - count(wears))) : had ? T.have(T.item[i]) : T.used(who(j.wallet))].filter(Boolean).join(' ');
      if (wears === ALL && f.wears !== ALL) setTimeout(rain, 500);
    });
  },

  // ------------------------------------------------ what to say and which buttons to show
  tell() {
    const N = T.net;
    if (this.busy) return N[this.busy];
    if (this.choosing) return N.choose;
    if (this.note && !this.playing()) return this.note();
    if (this.status !== 'ok') return N[{ load: 'reading', bad: 'notGame', fail: 'readFail', none: 'notGame' }[this.status]];
    if (!world.ready) return T.loading;
    if (!this.wallet) return N.needWallet;
    if (!this.playing()) return (this.isGift() ? N.gift + ' ' : '') + N.hatch;
    const left = this.restLeft();
    return [this.note ? this.note() : '', left ? N.rest(clock(left)) : this.note ? '' : N.ready].filter(Boolean).join(' ');
  },
  controls() {
    show('solo', false); show('chain', true);
    const N = T.net, b = (id, t, cls = 'btn alt') => `<button class="${cls}" data-do="${id}">${esc(t)}</button>`, row = []; let html = '';
    if (this.choosing) row.push(choices(this.choosing));
    else if (this.status !== 'ok') { /* still reading */ }
    else if (!this.wallet) row.push(b('connect', N.connect, 'btn'));
    else if (this.naming()) { row.push(b('here', N.hatchBtn, 'btn'), b('other', N.other)); if (this.mine) row.push(b('play', N.cancel, 'lnk')); }
    else {
      html += `<div class="bar" aria-hidden="true"><i id="restBar"></i></div>`;
      if (this.all.length > 1) html += `<label><span class="sr">${esc(N.which)}</span><select id="pick">${this.all.map(f => `<option value="${f.id}" ${f.id === this.mine.id ? 'selected' : ''}>${esc(f.name)} #${f.id}</option>`).join('')}</select></label>`;
      if (this.mine.wears !== ALL) row.push(b('hint', T.hint, 'btn'));
      row.push(b('hatch', N.hatchOne));
    }
    put($('chainBox'), html + `<div class="row">${row.join('')}</div>`);
    if ($('restBar')) $('restBar').style.width = 100 - Math.min(100, this.restLeft() / (this.info.wait || 1) * 100) + '%';
    const naming = this.naming(); if (naming && document.activeElement !== $('nick')) $('nick').value = this.nick ||= NAMES[dice(NAMES.length)];
  },
};
const refused = e => e?.code === 4001 || e?.code === 'ACTION_REJECTED' || e?.data?.originalError?.code === 4001 || /user (rejected|denied|cancell?ed)/i.test(e?.message || '');
function human(e) { // turns any error into words for a player
  if (e instanceof Plain) return e;
  if (refused(e)) return new Plain(T.net.cancelled);
  const data = typeof e?.data === 'string' ? e.data : e?.data?.originalError?.data || e?.data?.data, name = typeof data === 'string' && DATA.errors[data.slice(0, 10)];
  if (name) return new Plain(T.net.err[name] || T.net.failed);
  if (/insufficient funds|enough funds/i.test(e?.message || '')) return new Plain(T.net.noMoney);
  console.warn(e); // details for a developer
  return new Plain(e?.final || e?.code !== undefined ? T.net.failed : T.net.readFail);
}

// ---------------------------------------------------------------- the rest of the page
const params = new URLSearchParams(location.search), linked = [params.get('game') || '', GAME].find(isAddress) || '';
const ether = v => (Number(v) / 1e18).toFixed(7).replace(/0+$/, '').replace(/\.$/, '');
const clock = s => s < 60 ? `${s}\u00a0s` : s < 3600 ? `${Math.ceil(s / 60)}\u00a0min` : `${Math.floor(s / 3600)}\u00a0h ${Math.floor(s / 60 % 60)}\u00a0min`;
const choices = list => list.map((w, i) => `<button class="btn alt" data-w="${i}">${esc(w.info.name)}</button>`).join('');
function setup(message) {
  const N = T.net, c = chain, live = c.status === 'ok', launching = params.has('launch') && !c.address;
  $('modes').hidden = !c.address; $('toSolo').setAttribute('aria-pressed', game === solo); $('toChain').setAttribute('aria-pressed', game === chain);
  $('launch').hidden = !launching;
  $('goBtn').textContent = c.busy ? N[c.busy] : c.wallet ? N.launch.btn : N.connect; $('goBtn').disabled = !!c.busy;
  put($('goPick'), !c.wallet && c.choosing ? choices(c.choosing) : '');
  $('goMsg').textContent = message || (c.note && !live ? c.note() : c.choosing ? N.choose : [c.wallet ? short(c.wallet) + '.' : '', launchCost ? N.launch.cost(launchCost) : ''].join(' ').trim());
  $('gameInfo').hidden = !live; if (!live) return;
  $('gStat').textContent = N.stat(c.info.total, c.info.maxSold + c.info.maxGifted); $('scan').href = `${INK.scan}/address/${c.address}`;
  $('home').hidden = !c.wallet; if (!c.wallet) return;
  const mine = c.fleas.filter(f => f.host === c.wallet && f.owner !== c.wallet && !f.hidden);
  $('homeMsg').textContent = mine.length ? N.mine.some(mine.length) : N.mine.none;
  put($('homeList'), mine.slice(0, 12).map(f => `<li>${bug(f, 'h' + f.id)}<div><b>${esc(f.name)}</b><small>${esc(T.others.on(place(f.at)))}</small></div></li>`).join(''));
  $('door').disabled = !!c.busy; $('door').textContent = c.info.closed ? N.mine.reopen : N.mine.close;
}
function askWallet() {
  const list = wallets();
  chain.note = null; chain.choosing = null;
  if (list.length === 1) return chain.connect(list[0]);
  if (list.length) chain.choosing = list; else chain.note = () => T.net.noWallet;
  if (game === chain) panel();
  setup();
}
const choose = e => {
  const b = e.target.closest('[data-w]');
  if (!b || !chain.choosing) return false;
  const w = chain.choosing[+b.dataset.w];
  chain.choosing = null; chain.connect(w); if (game === chain) panel(); setup();
  return true;
};
function use(g) { game = g; store.set('mode', g === chain ? 'chain' : 'solo'); draw(); setup(); }
$('toSolo').onclick = () => use(solo);
$('toChain').onclick = () => { use(chain); chain.refresh(); };
$('chainBox').addEventListener('click', e => {
  if (choose(e)) return;
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (!what || chain.busy) return;
  if (what === 'connect') return askWallet();
  if (what === 'hint') return hint();
  if (what === 'here') return chain.hatch();
  if (what === 'other') { chain.look(); chain.note = null; draw(); return chain.refresh(); }
  Object.assign(chain, { mode: what, note: null, tip: -1, nick: '' }); // hatch another or cancel
  if (what === 'hatch') chain.look();
  draw();
});
$('chainBox').addEventListener('change', e => { if (e.target.id === 'pick') { Object.assign(chain, { picked: +e.target.value, note: null, tip: -1, mine: null }); chain.refresh(); } });
$('share').onclick = e => copy(`${location.origin}${location.pathname}${GAME && chain.address === GAME.toLowerCase() ? '' : '?game=' + chain.address}`, e.currentTarget);
$('door').onclick = () => chain.act(async () => { const to = chain.info.closed ? 0 : 1; await chain.send(chain.address, pack('setClosed', to)); chain.doors.clear(); await chain.until(() => chain.info.closed === to); });

// ---------------------------------------------------------------- launching a game: only on the page with ?launch
let launchCost = '';
const launchData = () => {
  const name = $('gName').value.trim() || 'Fleas', tick = $('gTick').value.trim() || 'FLEA', wait = Math.max(1, Math.round((+$('gWait').value || 20) * 3600));
  const tail = s => { const h = bytes(s); return word(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, '0'); }, a = tail(name), b = tail(tick), c = word(COLLECTIONS.length) + COLLECTIONS.map(x => word(x.at)).join('');
  return DATA.launch + word(128) + word(128 + a.length / 2) + word(wait) + word(128 + (a.length + b.length) / 2) + a + b + c;
};
async function price() { // what the launch costs right now
  try {
    const data = launchData(), [p, g, l] = await Promise.all([rpc('eth_gasPrice'), rpc('eth_estimateGas', [{ from: chain.wallet || '0x000000000000000000000000000000000000f1ea', data }]).catch(() => 6200000), rpc('eth_call', [{ to: '0x420000000000000000000000000000000000000F', data: '0xf1c7a58b' + word(data.length / 2 + 120) }, 'latest']).catch(() => 0)]);
    launchCost = ether(BigInt(p) * BigInt(g) + BigInt(l || 0));
  } catch (e) { console.warn(e); launchCost = ''; }
  setup();
}
$('goPick').addEventListener('click', choose);
$('goBtn').onclick = () => {
  if (!chain.wallet) return askWallet();
  chain.act(async () => {
    const r = await chain.send('', launchData());
    let to = []; for (let i = 0; i < 12 && !to.length; i++) { to = await ask(r.contractAddress, 'game').catch(() => []); if (!to.length) await sleep(700); }
    if (!to.length) throw new Plain(T.net.slow);
    const a = adr(to[0]); chain.open(a); use(chain);
    try { const u = new URL(location.href); u.search = '?game=' + a; history.replaceState(null, '', u); } catch { /* the address bar is a convenience */ }
    await chain.until(() => chain.status === 'ok');
    chain.note = () => T.net.launch.done; $('gameInfo').scrollIntoView({ block: 'center' });
  });
};

let beat = 0;
setInterval(() => { // the clock every second, fresh news every eight, the whole world every five minutes
  if (document.hidden || !world.ready) return;
  beat++;
  if (game === chain && chain.status === 'ok' && chain.mine && !chain.busy) { $('stage').classList.toggle('wait', !chain.ready()); panel(); }
  if (game === chain && beat % 8 === 0 && !chain.busy) chain.refresh();
  if (beat % 300 === 0) readWorld().then(() => { if (!solo.busy && !chain.busy) draw(); }).catch(() => {});
}, 1000);

onWords = setup;
onWorld = () => { if (chain.address) { if (chain.status === 'ok' && chain.view < 0) chain.look(); chain.refresh(); } };
if (params.has('launch')) price();
if (linked) { chain.open(linked); if (params.get('game') || store.get('mode') !== 'solo') use(chain); }
setup();
{ const back = store.get('wallet'); if (back) setTimeout(() => { const w = wallets().find(x => x.info.rdns === back) || (back === 'window' ? wallets()[0] : null); if (w) chain.connect(w, true); }, 300); }
begin();
