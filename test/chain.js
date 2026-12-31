// Starts a local network for the tests.
const { ethers } = require('ethers'), { compile } = require('../tools/compile.js');
async function start() {
  const hre = (await import('hardhat')).default, { provider } = await hre.network.connect('ink');
  const p = new ethers.BrowserProvider(provider, undefined, { cacheTimeout: -1 });
  p.pollingInterval = 20;
  const users = [];
  for (let i = 0; i < 8; i++) users.push(await p.getSigner(i));
  const C = compile();
  Object.assign(C, compile(['Cloth.sol'], 'test'));
  const make = async (name, signer, ...args) => { const c = await new ethers.ContractFactory(C[name].abi, C[name].code, signer).deploy(...args); await c.waitForDeployment(); return c; };
  const at = (name, addr, signer) => new ethers.Contract(addr, C[name].abi, signer);
  const skip = async s => { await provider.request({ method: 'evm_increaseTime', params: [s] }); await provider.request({ method: 'evm_mine', params: [] }); };
  const iface = new ethers.Interface(C.Fleas.abi);
  // Runs a call and returns 'ok' or the name of the error
  const why = async run => {
    try { const t = await run(); if (t?.wait) await t.wait(); return 'ok'; }
    catch (e) {
      const data = e.data?.data || e.data || e.info?.error?.data?.data || e.info?.error?.data || e.error?.data;
      try { return iface.parseError(data).name; } catch { return e.revert?.name || e.reason || e.shortMessage || e.message; }
    }
  };
  return { ethers, provider, p, users, C, make, at, skip, why };
}
const nick = s => { const b = Buffer.from(s, 'utf8'); if (b.length > 32) throw Error('too long'); return '0x' + b.toString('hex').padEnd(64, '0'); };
module.exports = { start, nick };
