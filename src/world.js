// The real thing: eight NFT collections on Ink and everything the site reads about them.
// Nothing here needs a wallet. Owners and pictures come straight from the network.
const INK = { id: 57073, hex: '0xdef1', name: 'Ink', rpc: ['https://rpc-gel.inkonchain.com', 'https://rpc-qnd.inkonchain.com'], scan: 'https://explorer.inkonchain.com' };

// The order is the order of the items in art.js. top: the highest number worth asking for.
const COLLECTIONS = [
  { name: 'Stowaways', at: '0xc8d9d2b32f8f367fdef851328c78a59fefed01c4', top: 5000 },
  { name: 'Dogfers', at: '0x0020e9b6ed7af849dcb0ba225d0ea58584f5a6a9', top: 5000 },
  { name: 'INKIES', at: '0xafbe27d27a524d631714c2a362e5fd2f8998834a', top: 4096 },
  { name: 'Haunted Laundry', at: '0x78a4ffa65e8f7cb648810776ad4cd0e71e1fb16b', top: 3000 },
  { name: 'Octocore', at: '0x2bfd28383996a0717f50819d1a51bd2cea6f929d', top: 6000 },
  { name: 'Idle Acres', at: '0x13c6a3ee2446eacdebfb4de51dfb58695c4fe2a6', top: 3333 },
  { name: 'PressINK', at: '0x37c3f265af800d9459d5659d8ff0d0c7c4784a53', top: 10000 },
  { name: 'The Holding Company', at: '0x48587f1525c7dca5c91e2ab34808cbe081039ff3', top: 3000 },
];
const DATA = /*CHAINDATA*/null;
const ZERO = '0x' + '0'.repeat(40), DEAD = '0x000000000000000000000000000000000000dead';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------- talking to a network node
let node = 0;
async function rpc(method, params = []) {
  let last;
  for (let k = 0; k < 5; k++) {
    try {
      const r = await fetch(INK.rpc[node], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(12000) });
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
const slots = hex => (hex || '0x').slice(2).match(/.{64}/g) || [], num = w => Number(BigInt('0x' + w)), adr = w => '0x' + w.slice(24);
const textOf = hex => new TextDecoder().decode(Uint8Array.from(hex.match(/../g) || [], h => parseInt(h, 16)));
const pool = (n, jobs) => { let i = 0; return Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) await jobs[i++](); })); };

// ---------------------------------------------------------------- who owns what
// world.own[collection][number] is the number of a wallet in world.wallets, 0 means nobody.
const world = { own: COLLECTIONS.map(() => []), wallets: [ZERO], index: new Map([[ZERO, 0]]), held: new Map(), total: 0, ready: false };
const walletNo = a => { let i = world.index.get(a); if (i === undefined) { i = world.wallets.push(a) - 1; world.index.set(a, i); } return i; };

// A tiny program that runs inside eth_call and is never deployed: asks one collection about a thousand numbers at once.
async function ownersOf(col, from, to) {
  const hex = await rpc('eth_call', [{ data: DATA.owners + word(COLLECTIONS[col].at) + word(from) + word(to) }, 'latest']);
  return hex.slice(4).match(/.{40}/g).map(a => { a = '0x' + a.toLowerCase(); return a === DEAD ? 0 : walletNo(a); });
}
async function readWorld(progress = () => {}) {
  const jobs = [], own = COLLECTIONS.map(() => []); let done = 0;
  COLLECTIONS.forEach((c, col) => { for (let a = 0; a <= c.top; a += 1000) jobs.push(async () => { const b = Math.min(c.top + 1, a + 1000); (await ownersOf(col, a, b)).forEach((w, i) => { own[col][a + i] = w; }); progress(++done / jobs.length); }); });
  await pool(8, jobs);
  world.own = own; settle();
}
function settle() { // who holds which NFTs, from the numbers above
  const held = new Map(); let total = 0;
  world.own.forEach((list, col) => list.forEach((w, n) => { if (!w) return; total++; const k = keyOf(col, n), h = held.get(w); if (h) h.push(k); else held.set(w, [k]); }));
  Object.assign(world, { held, total, ready: true });
}
// The neighbourhood of one NFT, read again: things get sold all the time.
async function readAround(key) {
  const col = colOf(key), a = Math.max(0, numOf(key) - 11), b = Math.min(COLLECTIONS[col].top + 1, numOf(key) + 12), list = await ownersOf(col, a, b);
  let news = false; list.forEach((w, i) => { if (world.own[col][a + i] !== w) { world.own[col][a + i] = w; news = true; } });
  if (news && world.ready) settle();
  return news;
}

// ---------------------------------------------------------------- pictures and names
const nfts = new Map(), waiting = []; let busyArt = 0;
const web = u => String(u || '').replace(/^ipfs:\/\/(ipfs\/)?/, 'https://ipfs.filebase.io/ipfs/');
const safeImage = u => /^(data:image\/|https:\/\/)/.test(u) ? u : '';
async function readNft(key) {
  const hex = await rpc('eth_call', [{ to: COLLECTIONS[colOf(key)].at, data: '0xc87b56dd' + word(numOf(key)) }, 'latest']), w = slots(hex);
  const uri = textOf(hex.slice(130, 130 + num(w[1]) * 2)); let j;
  if (uri.startsWith('data:')) { const i = uri.indexOf(','), body = uri.slice(i + 1); j = JSON.parse(/;base64/.test(uri.slice(0, i)) ? new TextDecoder().decode(Uint8Array.from(atob(body), c => c.charCodeAt(0))) : decodeURIComponent(body)); }
  else j = await (await fetch(web(uri), { signal: AbortSignal.timeout(12000) })).json();
  let image = web(j.image || j.image_data);
  if (image.startsWith('<svg')) image = 'data:image/svg+xml;utf8,' + encodeURIComponent(image);
  return { name: String(j.name || '').slice(0, 80), image: safeImage(image) };
}
function nft(key) { // a few at a time, every NFT only once
  if (!nfts.has(key)) nfts.set(key, new Promise(done => { waiting.push(async () => done(await readNft(key).catch(() => ({ name: '', image: '' })))); }));
  while (busyArt < 6 && waiting.length) { busyArt++; waiting.shift()().finally(() => { busyArt--; if (waiting.length) nft(key); }); }
  return nfts.get(key);
}
module.exports = { INK, COLLECTIONS, world };
