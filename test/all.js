// All checks: npm test
const { start, nick } = require('./chain.js'), A = require('../src/art.js'), X = require('../src/rules.js');
let bad = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) bad++; console.log(cond ? 'ok   ' : 'FAIL ', name, cond ? '' : JSON.stringify(got, (_, v) => typeof v === 'bigint' ? '' + v : v)); };
const note = (...a) => console.log('      ', ...a);

// A made-up world for the rules: eight collections, some numbers burned, wallets with several NFTs
function madeUp(seed, wallets = 60, top = 90) {
  const R = rand(seed), w = { own: Array.from({ length: 8 }, () => []), wallets: ['0x0'], held: new Map() };
  for (let i = 1; i <= wallets; i++) w.wallets.push('0x' + i);
  for (let c = 0; c < 8; c++) for (let n = 1; n <= top; n++) w.own[c][n] = R() < .1 ? 0 : 1 + (R() * wallets | 0);
  hold(w); return w;
}
const hold = w => { w.held = new Map(); w.own.forEach((l, c) => l.forEach((o, n) => { if (o) w.held.set(o, [...(w.held.get(o) || []), X.keyOf(c, n)]); })); };
const all = m => [m.prev, m.next, ...m.mates].filter(k => k >= 0);
function rand(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ================================================================ the rules on the site
function rules() {
  // The hint: a second, slower search that opens every state must find the same distance
  let diff = 0, tries = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const w = madeUp(seed), R = rand(seed + 99), f = X.newFlea('', 0); let key; do key = X.keyOf(R() * 8 | 0, 1 + (R() * 90 | 0)); while (!X.ownerAt(w, key));
    X.arrive(f, key, w.wallets[X.ownerAt(w, key)], 'born');
    for (let step = 0; step < 14 && f.wears !== X.ALL; step++) {
      const near = X.nearest(w, f), slow = (() => { let ring = new Set([f.at]); const seen = new Set(ring); for (let d = 1; d < 60; d++) { const wider = new Set(); for (const k of ring) for (const t of all(X.moves(w, k))) { if (X.gives(f, t, w.wallets[X.ownerAt(w, t)])) return d; if (!seen.has(t)) { seen.add(t); wider.add(t); } } ring = wider; if (!ring.size) return 0; } })();
      tries++; if ((near ? near.jumps : 0) !== slow) diff++;
      if (!near) break;
      if (!all(X.moves(w, f.at)).includes(near.go)) diff++;
      X.arrive(f, near.go, w.wallets[X.ownerAt(w, near.go)], 'jump');
    }
  }
  ok(`the hint is always the shortest way, ${tries} places`, diff === 0, diff);
  let stuck = 0; const jumps = [];
  for (let seed = 1; seed <= 200; seed++) {
    const w = madeUp(1000 + seed), f = X.newFlea('', 0); let key = X.keyOf(seed % 8, 1); while (!X.ownerAt(w, key)) key++;
    X.arrive(f, key, w.wallets[X.ownerAt(w, key)], 'born');
    while (f.wears !== X.ALL && f.jumps < 200) { const n = X.nearest(w, f); if (!n) break; X.arrive(f, n.go, w.wallets[X.ownerAt(w, n.go)], 'jump'); }
    f.wears === X.ALL ? jumps.push(f.jumps) : stuck++;
  }
  jumps.sort((a, b) => a - b); ok('200 worlds: following the hint always completes the wardrobe', !stuck, stuck); note('jumps for all eight:', jumps[0], 'to', jumps.at(-1), 'usually', jumps[100]);
}

// ================================================================ the contracts
async function contracts() {
  const { ethers, p, users, C, make, at, skip, why } = await start();
  const [me, friend, nina, max, rita, gus] = users, a = u => u.address, DAY = 20 * 3600;

  // ---------- three collections with owners set by hand
  const cloth = []; for (let i = 0; i < 4; i++) cloth.push(await make('Cloth', me));
  const art = await make('FleaArt', me), mute = await make('Mute', me);
  const g = await make('Fleas', me, 'Fleas', 'FLEA', a(me), art.target, [cloth[0].target, cloth[1].target, cloth[2].target], { wait: DAY, price: 1000n, maxSold: 5, maxGifted: 1 });
  const set = async (c, id, u) => (await cloth[c].set(id, u ? a(u) : ethers.ZeroAddress)).wait();
  // fabric 0: #1 Nina, #2 Max, #3 Rita. Fabric 1: #1 Nina, #2 Gus. Fabric 2: #7 Max, #8 Rita
  await set(0, 1, nina); await set(0, 2, max); await set(0, 3, rita); await set(1, 1, nina); await set(1, 2, gus); await set(2, 7, max); await set(2, 8, rita);
  const F = g.connect(friend), card = async id => (await g.cards(id, 1))[0], trail = async id => (await g.trailOf(id)).map(s => [Number(s.col), Number(s.num), Number(s.kind), s.host]);

  ok('hatching without paying is refused', await why(() => F.hatch(nick('Pogo'), 0, 1)) === 'WrongPrice');
  ok('so is an NFT that does not exist', await why(() => F.hatch(nick('Pogo'), 0, 99, { value: 1000 })) === 'NobodyThere');
  ok('and a collection that is not listed', await why(() => F.hatch(nick('Pogo'), 3, 1, { value: 1000 })) === 'NobodyThere');
  await (await F.hatch(nick('Pogo'), 0, 1, { value: 1000 })).wait();
  let c = await card(1), t = await trail(1);
  ok('a flea hatches and gets its first item', c.owner === a(friend) && c.host === a(nina) && c.wears === 1n && t[0][2] === 5, [c, t]);
  ok('hatching does not count as a visit', !(await g.visited(a(nina))));
  ok('no jump on the first day', await why(() => F.jump(1, 1, 1)) === 'TooEarly');
  await skip(DAY);
  ok('nobody can move my flea', await why(() => g.jump(1, 1, 1)) === 'NotYourFlea');
  ok('no jump to the same place', await why(() => F.jump(1, 0, 1)) === 'SamePlace');
  ok('no jump over a live number', await why(() => F.jump(1, 0, 3)) === 'TooFar');
  ok('no jump into another wallet of another collection', await why(() => F.jump(1, 1, 2)) === 'TooFar');
  let r = await (await F.jump(1, 1, 1)).wait(); c = await card(1);
  ok('jump within one wallet: new place, no second item', c.col === 1n && c.num === 1n && c.wears === 1n && c.jumps === 1n, c);
  note('gas for a jump', Number(r.gasUsed));
  ok('the wallet it jumped to has been visited', await g.visited(a(nina)));
  ok('no second jump on the same day', await why(() => F.jump(1, 1, 2)) === 'TooEarly');
  await skip(DAY); r = await (await F.jump(1, 1, 2)).wait(); c = await card(1);
  ok('the next number with a new owner gives an item', c.wears === 3n && c.host === a(gus), c);
  note('gas for a jump with an item', Number(r.gasUsed));

  // ---------- rides
  await set(1, 2, max); await skip(DAY);
  await (await F.jump(1, 2, 7)).wait(); c = await card(1); t = await trail(1);
  ok('the NFT was sold: the flea rode to Max and jumped inside his wallet', c.rides === 1n && c.host === a(max) && c.wears === 7n && t.at(-2)[2] === 2 && t.at(-1)[2] === 1, [c, t]);
  await set(2, 7, rita); await skip(DAY); await (await F.jump(1, 2, 8)).wait(); c = await card(1);
  ok('the second ride counts too', c.rides === 2n && c.host === a(rita), c);
  await (await F.hatch(nick('Dot'), 0, 1, { value: 1000 })).wait(); await skip(DAY); await (await F.jump(2, 1, 1)).wait();
  await set(1, 1, rita); await skip(DAY); await (await F.jump(2, 2, 8)).wait(); c = await card(2); t = await trail(2);
  ok('a ride to a new owner brings the item of that fabric', c.wears === 3n && t.at(-2)[2] === 3, [c, t]);
  await set(1, 1, nina);

  // ---------- burned NFTs
  await set(0, 5, gus); await (await F.hatch(nick('Spark'), 0, 3, { value: 1000 })).wait(); await skip(DAY);
  ok('an empty number can be stepped over', await g.isNext(0, 3, 5) && await g.isNext(0, 5, 3));
  ok('a live number cannot', !(await g.isNext(0, 1, 3)));
  await set(0, 3, null);
  ok('the NFT under the flea was burned: it steps to the next one', await why(() => F.jump(3, 0, 5)) === 'ok' && (await card(3)).host === a(gus));
  await set(0, 3, rita);
  await (await cloth[0].set(6, '0x000000000000000000000000000000000000dEaD')).wait(); await skip(DAY);
  ok('the 0x…dEaD graveyard is nobody', await why(() => F.jump(3, 0, 6)) === 'NobodyThere');
  await set(0, 16, nina); ok('more than ten numbers apart are not neighbours', !(await g.isNext(0, 5, 16)) && await g.isNext(0, 6, 16));

  // ---------- a wallet that keeps fleas out
  await (await g.connect(gus).setClosed(true)).wait(); await set(0, 6, max); await set(0, 4, gus);
  ok('no hatching in a closed wallet', await why(() => F.hatch(nick('Hedge'), 0, 4, { value: 1000 })) === 'NotWelcome');
  ok('a closed number is stepped over', await g.isNext(0, 3, 6));
  ok('a flea can leave a closed wallet', await why(() => F.jump(3, 0, 6)) === 'ok');
  await skip(DAY); ok('and cannot come back', await why(() => F.jump(3, 0, 5)) === 'NotWelcome');

  // ---------- the gift for a visited wallet
  ok('no gift without a visit', await why(() => g.connect(users[7]).hatchFree(nick('Asya'), 0, 1)) === 'NoGift');
  await (await g.connect(nina).hatchFree(nick('Asya'), 0, 1)).wait();
  ok('a visited wallet hatches one for free', (await g.gifted()) === 1n && (await card(await g.total())).owner === a(nina));
  ok('only once', await why(() => g.connect(nina).hatchFree(nick('Asya'), 0, 1)) === 'NoGift');
  ok('and only while gifts last', await why(() => g.connect(max).hatchFree(nick('Asya'), 0, 1)) === 'SoldOut');
  await set(0, 30, friend); await set(0, 31, max); await (await F.hatch(nick('Mine'), 0, 31, { value: 1000 })).wait(); await skip(DAY); await (await F.jump(await g.total(), 0, 30)).wait();
  ok('my own flea does not bring me a gift', !(await g.visited(a(friend))));

  // ---------- selling a flea, money, housekeeping
  await (await F.transferFrom(a(friend), a(rita), 1)).wait(); await skip(DAY);
  ok('a sold flea obeys its new owner', await why(() => F.jump(1, 0, 3)) === 'NotYourFlea' && await why(() => g.connect(rita).jump(1, 0, 3)) === 'ok');
  await (await F.hatch(nick('Five'), 0, 1, { value: 1000 })).wait();
  ok('no more fleas than planned', await why(() => F.hatch(nick('Six'), 0, 1, { value: 1000 })) === 'SoldOut');
  ok('only the owner takes the money', /Ownable/.test(await why(() => F.withdraw())) && await why(() => g.withdraw()) === 'ok' && await p.getBalance(g.target) === 0n);
  ok('only the owner adds a collection', /Ownable/.test(await why(() => F.addCollection(cloth[3].target))) && await why(() => g.addCollection(cloth[3].target)) === 'ok');
  ok('only the owner switches the art', /Ownable/.test(await why(() => F.setArt(cloth[3].target))));
  ok('a collection cannot be added twice', await why(() => g.addCollection(cloth[3].target)) === 'BadCollection');
  ok('a plain wallet is not a collection', await why(() => g.addCollection(a(nina))) === 'BadCollection');
  await (await g.addCollection(mute.target)).wait();
  ok('a collection that says nothing does not break the game', (await g.hostOf(4, 1)) === ethers.ZeroAddress);
  ok('NFT and picture refresh standards are declared', await g.supportsInterface('0x80ac58cd') && await g.supportsInterface('0x49064906'));

  // ---------- names
  const free = await make('Fleas', me, 'B', 'B', a(me), art.target, [cloth[0].target], { wait: 0, price: 0, maxSold: 1000, maxGifted: 0 });
  const name = s => why(() => free.hatch(s.startsWith('0x') ? s : nick(s), 0, 1));
  ok('names: 14 letters of any alphabet are fine', await name('Fourteen-signs') === 'ok' && await name('\u0416\u0443\u0436\u0430') === 'ok' && await name('Ω-flea é') === 'ok');
  ok('names: empty, long and dangerous ones are not', (await Promise.all(['0x' + '0'.repeat(64), 'fifteen-letters', 'a"b', 'a<b', 'a>b', 'a&b', 'a\\b', 'a\nb', '0x' + '4100'.padEnd(62, '0') + '41'].map(async s => await name(s) === 'BadNick'))).every(Boolean));

  // ---------- the picture: the contract and the site draw the same thing
  const rnd = rand(5); let same = 0; const total = 60;
  for (let i = 0; i < total; i++) {
    const look = { id: i + 1, nick: ['Pogo', 'Biscuit', 'Dot 7'][i % 3], dna: i < 8 ? i * 4 + 31 : rnd() * 2 ** 32 >>> 0, wears: i < 9 ? (1 << i) - 1 : rnd() * 256 | 0, col: rnd() * 8 | 0 };
    if (await art.image({ ...look, nick: nick(look.nick), num: 1, jumps: 2, rides: 3 }) === A.picture(look)) same++;
  }
  ok(`the on-chain picture matches the site, ${same} of ${total}`, same === total);
  const uri = await g.tokenURI(1), meta = JSON.parse(Buffer.from(uri.split(',')[1], 'base64').toString());
  ok('NFT metadata is readable', meta.name === 'Pogo #1' && meta.image.startsWith('data:image/svg+xml;base64,') && meta.attributes.find(x => x.trait_type === 'Rides').value === 2 && meta.attributes.filter(x => x.trait_type === 'Wears').length === 3, meta.attributes);

  // ---------- launch with one signature
  const real = []; for (let i = 0; i < 8; i++) real.push(await make('Cloth', me));
  const L = await make('Launch', friend, 'Fleas', 'FLEA', DAY, real.map(x => x.target)), rec = await L.deploymentTransaction().wait(), game = at('Fleas', await L.game(), friend);
  ok('launch: whoever signed it owns the game', await game.owner() === a(friend) && (await game.allCollections()).join() === real.map(x => x.target).join());
  note('gas for the launch', Number(rec.gasUsed));
  const inf = await game.info(a(me)); ok('summary for the site', inf.wait === BigInt(DAY) && inf.price === 0n && inf.maxSold === 500n && inf.maxGifted === 500n && inf.total === 0n && inf.collections === 8n);
  await (await game.connect(gus).setClosed(true)).wait(); ok('closed wallets in one request', (await game.doors([a(me), a(gus), a(max)])).join() === 'false,true,false');
  // many owners at once, without a contract on the network
  await (await real[2].set(3, a(nina))).wait(); await (await real[2].set(5, a(rita))).wait();
  const raw = await p.call({ data: C.Owners.code + ethers.AbiCoder.defaultAbiCoder().encode(['address', 'uint256', 'uint256'], [real[2].target, 1, 1001]).slice(2) }), list = raw.slice(4).match(/.{40}/g);
  ok('reading a thousand owners in one request', list.length === 1000 && '0x' + list[2] === a(nina).toLowerCase() && '0x' + list[4] === a(rita).toLowerCase() && list.filter(x => !/^0+$/.test(x)).length === 2, list.length);

  await compare(); await random();

  // ---------- the site and the contract follow the same rules
  async function compare() {
    let diff = 0, steps = 0; const W = madeUp(77, 14, 16), R = rand(11), own2 = []; for (let i = 0; i < 8; i++) own2.push(await make('Cloth', me));
    const who = i => ethers.getAddress('0x' + i.toString(16).padStart(40, '1')); W.wallets = W.wallets.map((_, i) => i ? who(i) : ethers.ZeroAddress);
    const D = await make('Fleas', me, 'D', 'D', a(me), art.target, own2.map(x => x.target), { wait: 0, price: 0, maxSold: 1000, maxGifted: 0 });
    for (let c = 0; c < 8; c++) for (let k = 1; k <= 16; k++) if (W.own[c][k]) await own2[c].set(k, who(W.own[c][k]));
    for (let game = 1; game <= 3; game++) {
      let key; do key = X.keyOf(R() * 8 | 0, 1 + (R() * 16 | 0)); while (!X.ownerAt(W, key));
      const f = X.newFlea('x', 1), at2 = k => W.wallets[X.ownerAt(W, k)]; X.arrive(f, key, at2(key), 'born'); await (await D.hatch(nick('x'), X.colOf(key), X.numOf(key))).wait();
      for (let day = 1; day <= 40; day++) {
        // NFTs are sold and burned at night, sometimes the one under the flea
        for (let k = 0; k < 2; k++) { const c = R() * 8 | 0, n = 1 + (R() * 16 | 0), key2 = X.keyOf(c, n), to = key2 !== f.at && R() < .15 ? 0 : 1 + (R() * 14 | 0); W.own[c][n] = to; await (await own2[c].set(n, to ? who(to) : ethers.ZeroAddress)).wait(); }
        if (day % 7 === 0) { const c = X.colOf(f.at), n = X.numOf(f.at), to = 1 + (R() * 14 | 0); W.own[c][n] = to; await (await own2[c].set(n, who(to))).wait(); }
        hold(W);
        const can = all(X.moves(W, f.at)), set = new Set(can);
        for (let k = 0; k < 6; k++) { const t = k < 2 && can.length ? can[R() * can.length | 0] : X.keyOf(R() * 8 | 0, 1 + (R() * 16 | 0)), w = await why(() => D.jump.staticCall(game, X.colOf(t), X.numOf(t))); if ((w === 'ok') !== set.has(t)) diff++; steps++; }
        if (!can.length) continue;
        if (at2(f.at) !== f.trail.at(-1).wallet) X.arrive(f, f.at, at2(f.at), 'ride');
        const near = X.nearest(W, f), t = near && R() < .8 ? near.go : can[R() * can.length | 0];
        X.arrive(f, t, at2(t), 'jump'); await (await D.jump(game, X.colOf(t), X.numOf(t))).wait();
      }
      const k = (await D.cards(game, 1))[0], tr = await D.trailOf(game); steps += tr.length;
      if (Number(k.wears) !== f.wears || Number(k.jumps) !== f.jumps || Number(k.rides) !== f.rides || tr.length !== f.trail.length) diff++;
      f.trail.forEach((s, i) => { const z = tr[i], kind = { born: 4, jump: 0, ride: 2 }[s.kind] + (s.item ? 1 : 0); if (!z || X.keyOf(Number(z.col), Number(z.num)) !== s.key || Number(z.kind) !== kind || z.host !== s.wallet) diff++; });
    }
    ok(`the site and the contract agree on the rules, ${steps} comparisons`, diff === 0, diff);
  }

  // ---------- random play: five players do anything at all, every answer is checked against a separate model
  async function random() {
    const R = rand(2027), pick = list => list[R() * list.length | 0], COL = 4, NUM = 14, WAIT = 1000, crowd = users.slice(1, 6), dead = '0x000000000000000000000000000000000000dEaD';
    const cs = []; for (let i = 0; i < COL; i++) cs.push(await make('Cloth', me));
    const G = await make('Fleas', me, 'R', 'R', a(me), art.target, cs.map(x => x.target), { wait: WAIT, price: 7n, maxSold: 9, maxGifted: 3 });
    const M = { own: {}, shut: new Set(), visited: new Set(), took: new Set(), fleas: [], sold: 0, gifted: 0 }, at2 = (c, k) => c + '/' + k;
    const host = (c, k) => { const o = M.own[at2(c, k)]; return !o || o === dead ? null : o; }, clock2 = async () => (await p.getBlock('latest')).timestamp;
    const give = async (c, k, to) => { M.own[at2(c, k)] = to; await (await cs[c].set(k, to || ethers.ZeroAddress)).wait(); };
    for (let c = 0; c < COL; c++) for (let k = 1; k <= NUM; k++) await give(c, k, R() < .8 ? a(pick(crowd)) : null);
    const land = (f, h, kind, now) => { const item = !(f.wears >> f.c & 1) && !f.used.has(h); if (item) { f.wears |= 1 << f.c; f.used.add(h); } f.host = h; f.trail.push([h, f.c, f.k, kind | (item ? 1 : 0)].join()); };
    const beside = (c, x, y) => { const [lo, hi] = x < y ? [x, y] : [y, x]; if (lo === hi || hi - lo > 10) return false; for (let i = lo + 1; i < hi; i++) if (host(c, i) && !M.shut.has(host(c, i))) return false; return true; };
    const hatch = (u, c, k, free) => {
      if (free ? !M.visited.has(a(u)) || M.took.has(a(u)) : false) return 'NoGift';
      if (free ? M.gifted === 3 : M.sold === 9) return 'SoldOut';
      if (!host(c, k)) return 'NobodyThere';
      if (M.shut.has(host(c, k))) return 'NotWelcome';
      if (free) { M.took.add(a(u)); M.gifted++; } else M.sold++;
      M.fleas.push({ owner: a(u), c, k, at: 0, wears: 0, used: new Set(), jumps: 0, rides: 0, trail: [], fresh: true });
      return 'ok';
    };
    const seen = {}; let wrong = 0, count = 0;
    const same2 = (what, want, got) => { count++; seen[`${what}: ${want}`] = (seen[`${what}: ${want}`] || 0) + 1; if (want !== got) { wrong++; if (wrong < 4) note('differs:', what, 'expected', want, 'got', got); } };
    for (let i = 0; i < 900; i++) {
      const u = pick(crowd), dice = R(), c = R() * (COL + .2) | 0, k = 1 + (R() * (NUM + 1) | 0);
      if (dice < .06) { const w = hatch(u, c, k, false), got = await why(() => G.connect(u).hatch(nick('n' + i), c, k, { value: 7 })); same2('hatch', w, got); }
      else if (dice < .1) { const w = hatch(u, c, k, true), got = await why(() => G.connect(u).hatchFree(nick('g' + i), c, k)); same2('gift', w, got); }
      else if (dice < .28) await give(R() * COL | 0, 1 + (R() * NUM | 0), R() < .82 ? a(pick(crowd)) : R() < .5 ? dead : null);
      else if (dice < .31) { const on = !M.shut.has(a(u)) && M.shut.size < 2; on ? M.shut.add(a(u)) : M.shut.delete(a(u)); await (await G.connect(u).setClosed(on)).wait(); }
      else if (dice < .35 && M.fleas.length) { const id = R() * M.fleas.length | 0, f = M.fleas[id], from = crowd.find(x => a(x) === f.owner), to = pick(crowd); await (await G.connect(from).transferFrom(f.owner, a(to), id + 1)).wait(); f.owner = a(to); }
      else if (dice < .55) await skip(WAIT * (R() < .5 ? 1 : .4) | 0);
      else if (M.fleas.length) {
        const id = R() * M.fleas.length | 0, f = M.fleas[id], who = R() < .92 ? crowd.find(x => a(x) === f.owner) : u;
        let tc = c, tk = k; const q = R(), mate = Object.entries(M.own).filter(([, o]) => o && o === host(f.c, f.k)).map(([s]) => s.split('/').map(Number));
        if (q < .45) { tc = f.c; tk = f.k + pick([-1, 1, 1, 2, -2, 3]); } else if (q < .85 && mate.length) [tc, tk] = pick(mate);
        if (tk < 0) tk = 0;
        // the model decides first
        const from = host(f.c, f.k), to = host(tc, tk), now = await clock2(), jumpAt = now + 1; let w = 'ok';
        if (a(who) !== f.owner) w = 'NotYourFlea'; else if (jumpAt < f.at + WAIT) w = 'TooEarly'; else if (tc === f.c && tk === f.k) w = 'SamePlace'; else if (!to) w = 'NobodyThere'; else if (M.shut.has(to)) w = 'NotWelcome'; else if (from !== to && !(tc === f.c && beside(tc, f.k, tk))) w = 'TooFar';
        const got = await why(() => G.connect(who).jump(id + 1, tc, tk)); same2('jump', w, got);
        if (w === 'ok') { if (from && from !== f.host && !M.shut.has(from)) { f.rides++; land(f, from, 2); } f.c = tc; f.k = tk; f.jumps++; if (to !== a(who)) M.visited.add(to); land(f, to, 0); f.at = await clock2(); }
      }
      const f = M.fleas.at(-1); if (f?.fresh) { f.fresh = false; land(f, host(f.c, f.k), 4); f.at = await clock2(); }
    }
    const all = await G.cards(1, 100);
    same2('number of fleas', M.fleas.length, all.length);
    for (let i = 0; i < M.fleas.length; i++) {
      const f = M.fleas[i], z = all[i], tr = (await G.trailOf(i + 1)).map(s => [s.host, Number(s.col), Number(s.num), Number(s.kind)].join());
      same2('final state', [f.owner, f.c, f.k, f.wears, f.jumps, f.rides, f.at + WAIT, host(f.c, f.k) || ethers.ZeroAddress].join(), [z.owner, z.col, z.num, z.wears, z.jumps, z.rides, z.readyAt, z.host].join());
      same2('diary', f.trail.join(' '), tr.join(' '));
    }
    for (const u of crowd) { const s = await G.info(a(u)); same2('wallet', [M.visited.has(a(u)) && !M.took.has(a(u)) && M.gifted < 3 ? 1 : 0, M.shut.has(a(u)) ? 1 : 0, M.sold, M.gifted].join(), [s.canHatchFree, s.closed, s.sold, s.gifted].join()); }
    ok(`random play: ${count} answers of the contract match the model`, wrong === 0, wrong);
    note(Object.entries(seen).filter(([k]) => /^(jump|hatch|gift)/.test(k)).map(([k, v]) => `${k} ${v}`).join(', '));
  }
}

rules();
contracts().then(() => { console.log(bad ? `\nFAILED: ${bad} of ${n}` : `\nAll ${n} checks passed`); process.exit(bad ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
