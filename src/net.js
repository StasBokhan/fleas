// The game on the Ink test network. The wallet only signs what you do; the site reads everything itself from public nodes.
const GAME = ''; // the address of your game: put it here and the site opens it by itself
const INK = { id: 763373, hex: '0xba5ed', name: 'Ink Sepolia', rpc: ['https://rpc-gel-sepolia.inkonchain.com', 'https://rpc-qnd-sepolia.inkonchain.com'], scan: 'https://explorer-sepolia.inkonchain.com' };
const FAUCET = 'https://faucet.inkfnd.com/';
const DATA = /*CHAINDATA*/null;
const ZERO = '0x' + '0'.repeat(40);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isAddress = a => /^0x[0-9a-fA-F]{40}$/.test(a);

class Plain extends Error {} // an error with words that can be shown as they are

// ---------------------------------------------------------------- talking to a network node
let node = 0;
async function rpc(method, params = []) {
  let last;
  for (let k = 0; k < 4; k++) {
    try {
      const r = await fetch(INK.rpc[node], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(10000) });
      const j = await r.json();
      if (!j.error) return j.result;
      const e = Error(j.error.message);
      e.code = j.error.code; e.data = j.error.data?.data || j.error.data;
      e.final = /revert/i.test(e.message) || typeof e.data === 'string' && e.data.startsWith('0x'); // the contract said no: asking again will not help
      throw e;
    } catch (e) { if (e.final) throw e; last = e; node = (node + 1) % INK.rpc.length; await sleep(250 * (k + 1)); }
  }
  throw last;
}
const word = v => BigInt(v).toString(16).padStart(64, '0');
const bytes = s => [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('');
const text32 = s => bytes(s).padEnd(64, '0');
const pack = (fn, ...args) => DATA.fn[fn] + args.map(a => typeof a === 'string' && a.length === 64 ? a : word(a)).join('');
const slots = hex => (hex || '0x').slice(2).match(/.{64}/g) || [], num = w => Number(BigInt('0x' + w)), adr = w => '0x' + w.slice(24);
const ask = (to, fn, ...args) => rpc('eth_call', [{ to, data: pack(fn, ...args) }, 'latest']).then(slots);
const textOf = hex => new TextDecoder().decode(Uint8Array.from(hex.match(/../g) || [], h => parseInt(h, 16)));

// ---------------------------------------------------------------- wallets
const announced = []; // wallets that introduced themselves (EIP-6963)
addEventListener('eip6963:announceProvider', e => { if (!announced.some(w => w.info.uuid === e.detail.info.uuid)) announced.push(e.detail); });
dispatchEvent(new Event('eip6963:requestAnnounce'));
const wallets = () => announced.length ? announced : window.ethereum ? [{ info: { name: 'Wallet', rdns: 'window' }, provider: window.ethereum }] : [];

const chain = {
  solo: false, rename: false, own: Array(CELLS).fill(null), fleas: [], all: [], mine: null, left: false, tip: -1, image: '', nick: '',
  address: '', wallet: '', provider: null, balance: null, info: null, fabrics: [], shut: new Set(), boss: '',
  status: 'none', mode: 'play', busy: '', note: null, choosing: null, picked: 0, skew: 0, face: '',

  now() { return Date.now() / 1000 + this.skew; },
  restLeft() { return this.mine ? Math.max(0, Math.ceil(this.mine.readyAt + 1 - this.now())) : 0; },
  ready() { return !this.busy && !!this.mine && this.restLeft() === 0; },
  title() { return this.mine ? patchName(this.mine.cell) : ''; },
  under() { return ''; },
  // The patch may have been sold under the flea. The contract counts that ride at the next jump, the highlights know it already.
  asIf() {
    const f = this.mine;
    if (!f) return null;
    const host = this.own[f.cell], v = { ...f, used: [...f.used] };
    if (host !== null && host !== f.trail.at(-1)?.wallet && !this.shut.has(host) && gives(v, f.cell, host)) { v.wears |= 1 << rowOf(f.cell); v.used.push(host); }
    return v;
  },
  reach() {
    const f = this.mine;
    if (!f || this.mode !== 'play' || this.status !== 'ok') return [];
    const open = c => this.own[c] !== null && !this.shut.has(this.own[c]), list = [];
    for (const step of [-1, 1]) for (let c = f.cell + step; c >= 0 && c < CELLS && rowOf(c) === rowOf(f.cell); c += step) if (open(c)) { list.push(c); break; }
    this.own.forEach((k, c) => { if (k === this.own[f.cell] && c !== f.cell && open(c) && !list.includes(c)) list.push(c); });
    return list;
  },
  naming() { return this.status === 'ok' && !!this.wallet && this.balance !== 0n && (!this.mine || this.mode === 'hatch' || this.mode === 'free'); },
  isGift() { return this.mode === 'free' || !this.mine && !!this.info?.gift; }, // the first flea is on the house if someone's flea came to visit

  // ------------------------------------------------ reading
  // One read at a time. Whoever asks during a read waits for a fresh round.
  refresh() {
    if (!this.address) return Promise.resolve();
    this.again = true;
    return this.running ??= (async () => { while (this.again && this.address) { this.again = false; await this.read(); } })().finally(() => { this.running = null; });
  },
  async until(test) { for (let i = 0; i < 10; i++) { await this.refresh(); if (test()) return true; await sleep(500); } return false; }, // a node can be a block behind
  async read() {
    const address = this.address, wallet = this.wallet, stale = () => address !== this.address || wallet !== this.wallet;
    try {
      const [inf, hosts, cards, money, list, boss] = await Promise.all([
        ask(address, 'info', wallet || ZERO), ask(address, 'quilt', 1, COLS), ask(address, 'cards', 1, 1000), wallet ? rpc('eth_getBalance', [wallet, 'latest']) : null,
        this.fabrics.length ? null : ask(address, 'allCollections'), this.fabrics.length ? null : ask(address, 'owner')]);
      if (inf.length < 11 || hosts.length < 2 + CELLS) throw Object.assign(Error('not a game'), { alien: true });
      const key = a => { const i = DATA.residents.indexOf(a); return i >= 0 ? i : a === ZERO ? null : a; };
      const own = hosts.slice(2, 2 + CELLS).map(w => key(adr(w))), n = num(cards[1]), fleas = [];
      for (let i = 0; i < n; i++) {
        const w = cards.slice(2 + i * 11, 13 + i * 11), row = num(w[5]), no = num(w[6]);
        if (row >= ROWS || no < 1 || no > COLS) continue;
        fleas.push({ key: num(w[0]), id: num(w[0]), owner: adr(w[1]), host: adr(w[2]), name: textOf(w[3]).replace(/\0+$/, ''), dna: num(w[4]), cell: cellAt(row, no), wears: num(w[7]) & ALL, jumps: num(w[8]), rides: num(w[9]), readyAt: num(w[10]), used: [], trail: [] });
      }
      const all = wallet ? fleas.filter(f => f.owner === wallet) : [], me = all.find(f => f.id === this.picked) || all.at(-1) || null;
      const people = [...new Set(own.filter(k => typeof k === 'string'))];
      const [trail, doors] = await Promise.all([me ? ask(address, 'trailOf', me.id) : [], Promise.all(people.map(a => ask(address, 'closed', a).then(w => num(w[0]) ? a : null)))]);
      if (stale()) { this.again = true; return; }
      if (me) for (let i = 2; i + 5 <= trail.length; i += 5) {
        const kind = num(trail[i + 4]), host = key(adr(trail[i])), item = !!(kind & 1);
        if (item) me.used.push(host);
        me.trail.push({ wallet: host, cell: cellAt(num(trail[i + 1]), num(trail[i + 2])), time: num(trail[i + 3]), kind: kind & 4 ? 'born' : kind & 2 ? 'ride' : 'jump', item });
      }
      const shut = new Set(doors.filter(Boolean));
      fleas.forEach(f => { f.hidden = shut.has(f.host); }); // whoever keeps fleas out does not see them on their patches
      const was = this.status === 'ok' && game === this ? snap() : null, old = this.mine, same = old && me && old.id === me.id, look = me && [me.id, me.wears, rowOf(me.cell)].join();
      if (same && old.cell % COLS !== me.cell % COLS) this.left = me.cell % COLS < old.cell % COLS;
      if (same && !this.busy && this.own[old.cell] !== own[me.cell]) this.note = null; // the patch was sold: let the panel tell about it
      if (was && !same) was.cell = was.wears = undefined;
      if (list) { this.fabrics = list.slice(2).map(adr); this.boss = adr(boss[0]); }
      const names = ['time', 'wait', 'price', 'collections', 'total', 'sold', 'maxSold', 'gifted', 'maxGifted', 'gift', 'closed'];
      this.info = Object.fromEntries(names.map((k, i) => [k, num(inf[i])]));
      Object.assign(this, { own, fleas, all, mine: me, picked: me ? me.id : this.picked, shut, status: 'ok', skew: this.info.time - Date.now() / 1000 });
      if (money !== null) this.balance = BigInt(money);
      if (!me) this.image = this.face = ''; else if (look !== this.face) { this.face = look; this.image = ''; this.portrait(address, me.id, look); }
      if (game === this) { if (!was || changed(was)) draw(was); else panel(); }
      setup();
    } catch (e) {
      if (stale()) { this.again = true; return; }
      if (e.alien || e.final) this.status = 'bad'; else if (this.status !== 'ok') this.status = 'fail';
      if (game === this) panel();
      setup();
    }
  },
  // The portrait comes straight from the contract: the NFT is drawn by the network, not by the site.
  async portrait(address, id, look) {
    try {
      const w = await ask(address, 'tokenURI', id), uri = textOf(w.slice(2).join('').slice(0, num(w[1]) * 2)), json = atob(uri.split(',')[1]);
      const meta = JSON.parse(new TextDecoder().decode(Uint8Array.from(json, c => c.charCodeAt(0))));
      if (this.face === look && meta.image.startsWith('data:image/svg+xml;base64,')) { this.image = meta.image; if (game === this) panel(); }
    } catch { if (this.face === look) this.face = ''; }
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
  phase(k) { this.busy = k; if (game === this) { panel(); $('gGo').classList.toggle('rest', !this.ready()); } setup(); },
  async act(run) { // one action at a time
    if (this.busy) return;
    this.note = null; this.phase('sign');
    try { await run(); } catch (e) { const m = human(e).message; this.busy = ''; this.note = () => m; if (game === this) panel(); setup(); await this.refresh(); this.note = () => m; }
    this.busy = ''; if (game === this) { drawGo(); panel(); } setup();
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
    Object.assign(this, { wallet: a.toLowerCase(), mine: null, all: [], balance: null, mode: 'play', note: null, choosing: null, face: '', image: '', picked: 0 });
    if (!a) store.set('wallet', '');
    if (game === this) draw();
    setup();
    if (this.address) this.refresh(); else if (this.wallet) this.money();
  },
  async money() {
    const wallet = this.wallet;
    try { const b = BigInt(await rpc('eth_getBalance', [wallet, 'latest'])); if (wallet === this.wallet) this.balance = b; } catch { /* the next refresh will show it */ }
    if (game === this) panel();
    setup();
  },
  open(a) {
    Object.assign(this, { address: a.toLowerCase(), fabrics: [], own: Array(CELLS).fill(null), fleas: [], all: [], mine: null, status: a ? 'load' : 'none', note: null, mode: 'play', face: '', image: '', info: null, picked: 0, shut: new Set() });
    store.set('game', this.address);
    try { const u = new URL(location.href); if (a) u.searchParams.set('game', a); else u.searchParams.delete('game'); history.replaceState(null, '', u); } catch { /* the address bar is a convenience */ }
    setup();
    return this.refresh();
  },

  // ------------------------------------------------ moves
  press(c) {
    if (this.status !== 'ok' || this.busy || this.own[c] === null) return;
    flash(c);
    const spot = () => T.look(patchName(c), patchOf(this.own[c])), tell = fn => { this.note = fn; panel(); };
    if (this.mode === 'buy') return this.own[c] === this.wallet ? tell(() => T.net.yours) : this.buy(c);
    if (this.naming()) return this.hatch(c);
    if (!this.mine) return tell(spot);
    if (!this.reach().includes(c)) return tell(() => `${spot()} ${c === this.mine?.cell ? T.here : T.far}`);
    if (!this.ready()) return tell(null);
    this.jump(c);
  },
  buy(c) {
    this.act(async () => {
      await this.send(this.fabrics[rowOf(c)], pack('buy', numOf(c)));
      await this.until(() => this.own[c] === this.wallet);
      this.mode = 'play'; this.note = () => T.net.bought(patchName(c));
    });
  },
  hatch(c) {
    const name = ($('nick').value || this.nick).trim(), free = this.isGift(), had = this.all.length;
    if (!name || [...name].length > 14 || bytes(name).length > 64 || /["\\<>&\x00-\x1f\x7f]/.test(name)) { this.note = () => T.net.err.BadNick; return panel(); }
    $('nick').blur(); // phones keep the keyboard open otherwise
    this.act(async () => {
      await this.send(this.address, pack(free ? 'hatchFree' : 'hatch', text32(name), rowOf(c), numOf(c)), free ? 0 : this.info.price);
      this.picked = 0; await this.until(() => this.all.length > had);
      this.mode = 'play'; this.nick = ''; this.note = () => T.net.hatched(name); ding();
    });
  },
  jump(c) {
    const f = this.mine, before = f.trail.length;
    this.act(async () => {
      await this.send(this.address, pack('jump', f.id, rowOf(c), numOf(c)));
      await this.until(() => this.mine?.id !== f.id || this.mine.trail.length > before);
      if (this.mine?.id !== f.id) return;
      const news = this.mine.trail.slice(before), rode = news.find(s => s.kind === 'ride'), j = news.findLast(s => s.kind === 'jump');
      if (!j) return;
      const r = rowOf(j.cell), wears = this.mine.wears, had = has(f.wears, r) || !!rode?.item && rowOf(rode.cell) === r;
      this.note = () => [rode ? T.rode(patchOf(rode.wallet), rode.item ? T.item[rowOf(rode.cell)] : '') : '', j.item ? (wears === ALL ? T.net.full : T.got(T.item[r], ROWS - count(wears))) : had ? T.have(T.item[r]) : usedBy(j.wallet)].filter(Boolean).join(' ');
      if (wears === ALL && f.wears !== ALL) setTimeout(rain, 500);
    });
  },

  // ------------------------------------------------ what to say and which buttons to show
  tell() {
    const N = T.net;
    if (this.busy) return N[this.busy];
    if (this.choosing) return N.choose;
    const playing = this.status === 'ok' && this.wallet && this.mine && this.mode === 'play';
    if (this.note && !playing) return this.note();
    if (this.status !== 'ok') return N[{ none: 'noGame', load: 'loading', bad: 'notGame', fail: 'readFail' }[this.status]];
    if (!this.wallet) return N.needWallet;
    if (this.balance === 0n) return N.poor;
    if (this.mode === 'buy') return N.buyPick;
    if (!playing) return [this.isGift() ? N.gift : '', N.hatch, !this.isGift() && this.info.price ? N.cost(ether(this.info.price)) : ''].filter(Boolean).join(' ');
    const f = this.mine, last = f.trail.at(-1), host = this.own[f.cell], left = this.restLeft();
    return [this.note ? this.note() : last && host !== null && host !== last.wallet && !this.shut.has(host) ? T.rode(patchOf(host), '') : '', left ? N.rest(clock(left)) : N.ready].filter(Boolean).join(' ');
  },
  controls() {
    show('solo', false); show('chain', true);
    const N = T.net, ok = this.status === 'ok', b = (id, t, cls = 'btn alt') => `<button class="${cls}" data-do="${id}">${esc(t)}</button>`, row = [];
    let html = '';
    if (this.choosing) row.push(choices(this.choosing));
    else if (this.status === 'none' || this.status === 'bad') row.push(`<a class="btn" href="#net">${esc(N.toLaunch)}</a>`);
    else if (!ok) { /* still reading */ }
    else if (!this.wallet) row.push(b('connect', N.connect, 'btn'));
    else if (this.balance === 0n) row.push(`<a class="btn" href="${FAUCET}" target="_blank" rel="noopener">${esc(N.faucet)}</a>`, b('addr', N.copyAddr), b('money', N.recheck));
    else if (this.mode !== 'play') row.push(b('play', N.cancel));
    else if (this.mine) {
      html += `<div class="bar" aria-hidden="true"><i id="restBar"></i></div>`;
      if (this.all.length > 1) html += `<label class="row"><span class="sr">${esc(N.which)}</span><select id="pick">${this.all.map(f => `<option value="${f.id}" ${f.id === this.mine.id ? 'selected' : ''}>${esc(f.name)} #${f.id}</option>`).join('')}</select></label>`;
      if (this.info.gift) { html += `<p>${esc(N.gift)}</p>`; row.push(b('free', N.giftBtn, 'btn')); }
      row.push(b('buy', N.buy), b('hatch', N.hatchOne));
    }
    html += `<div class="row">${row.join('')}</div>`;
    const box = $('chainBox');
    if (box.dataset.was !== html) { box.innerHTML = html; box.dataset.was = html; } // rebuild only on change, so an open list stays open
    if ($('restBar')) $('restBar').style.width = 100 - Math.min(100, this.restLeft() / (this.info.wait || 1) * 100) + '%';
    const naming = this.naming();
    $('nick').readOnly = !naming; $('nick').hidden = !naming && !this.mine;
    if (naming && document.activeElement !== $('nick')) $('nick').value = this.nick ||= NAMES[Math.random() * NAMES.length | 0];
  },
};
const changed = was => was.cell !== chain.mine?.cell || was.wears !== chain.mine?.wears || was.own.some((k, c) => k !== chain.own[c]) || chain.fleas.some(f => was.at[f.key] !== f.cell || was.dress[f.key] !== f.wears) || Object.keys(was.at).length !== chain.fleas.length;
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

// ---------------------------------------------------------------- the "Play on Ink" section
const ether = v => (Number(v) / 1e18).toFixed(7).replace(/0+$/, '').replace(/\.$/, '');
const clock = s => s < 60 ? `${s} s` : [s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':').replace(/^00:/, '');
const choices = list => list.map((w, i) => `<button class="btn alt" data-w="${i}">${esc(w.info.name)}</button>`).join('');
function setup(message) {
  const N = T.net, c = chain, live = c.status === 'ok';
  $('toSolo').setAttribute('aria-pressed', game === solo); $('toChain').setAttribute('aria-pressed', game === chain);
  $('steps').hidden = $('opener').hidden = live; $('tools').hidden = !live;
  $('s1ok').hidden = !c.wallet; if (c.wallet) $('s1ok').textContent = N.s1ok(short(c.wallet));
  $('connect').hidden = !!c.wallet || !!c.choosing;
  const pick = !c.wallet && c.choosing ? choices(c.choosing) : '';
  if ($('choice').innerHTML !== pick) $('choice').innerHTML = pick;
  $('s2ok').hidden = c.balance === null; if (c.balance !== null) $('s2ok').textContent = N.s2ok(ether(c.balance));
  $('copyAddr').hidden = $('recheck').hidden = !c.wallet;
  $('launch').disabled = !!c.busy; $('launch').textContent = c.busy ? N[c.busy] : N.s3btn;
  $('netMsg').textContent = message || (live ? '' : c.note ? c.note() : c.status !== 'none' ? c.tell() : '');
  if (!live) return;
  $('gAddr').textContent = c.address; $('scan').href = `${INK.scan}/address/${c.address}`;
  $('gStat').textContent = N.stat(c.info.total, c.info.maxSold + c.info.maxGifted, clock(c.info.wait)) + (c.boss === c.wallet ? ' ' + N.owner : '');
  $('door').hidden = !c.wallet; $('door').disabled = !!c.busy; $('door').textContent = c.info.closed ? N.reopen : N.close;
}
function askWallet() {
  const list = wallets();
  chain.note = null; chain.choosing = null;
  if (list.length === 1) return chain.connect(list[0]);
  if (list.length) chain.choosing = list; else chain.note = () => T.net.noWallet;
  if (game === chain) panel();
  setup(list.length ? T.net.choose : T.net.noWallet);
}
const choose = e => {
  const b = e.target.closest('[data-w]');
  if (!b || !chain.choosing) return false;
  const w = chain.choosing[+b.dataset.w];
  chain.choosing = null; chain.connect(w); if (game === chain) panel(); setup();
  return true;
};
$('choice').addEventListener('click', choose);
function use(g) {
  game = g; store.set('mode', g === chain ? 'chain' : 'solo'); $('nick').hidden = false; $('nick').readOnly = false;
  if (g === solo) say(() => solo.story()); else say(() => chain.tell());
  draw(); setup();
}
$('toSolo').onclick = () => use(solo);
$('toChain').onclick = () => { use(chain); chain.refresh(); };
$('connect').onclick = askWallet;
$('chainBox').addEventListener('click', e => {
  if (choose(e)) return;
  const what = e.target.closest('[data-do]')?.dataset.do;
  if (!what || chain.busy) return;
  if (what === 'connect') return askWallet();
  if (what === 'addr') return copy(chain.wallet, e.target.closest('button'));
  if (what === 'money') return chain.money();
  chain.mode = what; chain.note = null; chain.nick = ''; draw(); // buy, hatch, free or play
});
$('chainBox').addEventListener('change', e => { if (e.target.id === 'pick') { Object.assign(chain, { picked: +e.target.value, note: null, face: '', mine: null }); chain.refresh(); } });
$('copyAddr').onclick = e => copy(chain.wallet, e.currentTarget);
$('recheck').onclick = () => chain.money();
$('launch').onclick = () => {
  if (!chain.wallet) return askWallet();
  const name = $('gName').value.trim() || 'Fleas', tick = $('gTick').value.trim() || 'FLEA', wait = Math.min(86400, Math.max(5, Math.round(+$('gWait').value) || 30));
  const tail = s => { const h = bytes(s); return word(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, '0'); }, a = tail(name), b = tail(tick);
  chain.act(async () => {
    const r = await chain.send('', DATA.launch + word(96) + word(96 + a.length / 2) + word(wait) + a + b);
    let to = [];
    for (let i = 0; i < 12 && !to.length; i++) { to = await ask(r.contractAddress, 'game').catch(() => []); if (!to.length) await sleep(700); }
    if (!to.length) throw new Plain(T.net.slow);
    chain.open(adr(to[0])); use(chain);
    $('game').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
    await chain.until(() => chain.status === 'ok');
    chain.note = () => `${T.net.launched} ${T.net.hatch}`;
  });
};
$('open').onclick = () => { const a = $('openAddr').value.trim(); if (!isAddress(a)) return setup(T.net.badAddr); chain.open(a); use(chain); };
$('share').onclick = e => copy(`${location.origin}${location.pathname}?game=${chain.address}`, e.currentTarget);
$('leave').onclick = () => { if (chain.busy) return; chain.open(''); use(solo); };
$('check').onclick = () => {
  const a = $('who').value.trim().toLowerCase(), list = isAddress(a) ? chain.fleas.filter(f => f.host === a && !f.hidden) : [];
  $('foundMsg').textContent = !isAddress(a) ? T.net.badAddr : list.length ? T.net.found(list.length) : T.net.clean;
  $('found').innerHTML = list.slice(0, 24).map(f => `<img src="${poster(f)}" alt="${esc(f.name)}">`).join('');
};
$('door').onclick = () => chain.act(async () => { const to = chain.info.closed ? 0 : 1; await chain.send(chain.address, pack('setClosed', to)); await chain.until(() => chain.info.closed === to); });

let beat = 0;
setInterval(() => { // the clock every second, a fresh quilt every five
  if (game !== chain || document.hidden) return;
  if (chain.status === 'ok' && chain.mine && !chain.busy) { $('gGo').classList.toggle('rest', !chain.ready()); panel(); }
  if (++beat % (chain.status === 'bad' ? 20 : 5) === 0 && !chain.busy) chain.refresh();
}, 1000);

withNet = true; onWords = setup;
{
  const link = new URLSearchParams(location.search).get('game') || '', saved = store.get('game') || '', a = [link, GAME, saved].find(isAddress);
  if (a) chain.open(a);
  words(); // the section is here now, so its words go in too
  if (a && (link || GAME || store.get('mode') === 'chain')) use(chain); else setup();
  const back = store.get('wallet');
  if (back) setTimeout(() => { const w = wallets().find(x => x.info.rdns === back) || (back === 'window' ? wallets()[0] : null); if (w) chain.connect(w, true); }, 300);
}
