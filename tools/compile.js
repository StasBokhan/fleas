// Compiles the contracts with the solc package from npm and returns bytecode and ABI.
const fs = require('fs'), path = require('path'), solc = require('solc'), root = path.join(__dirname, '..');
const settings = { optimizer: { enabled: true, runs: 200 }, evmVersion: 'cancun', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } } };
function compile(files = ['Fleas.sol', 'FleaArt.sol', 'Launch.sol', 'Owners.sol'], dir = 'contracts') {
  const sources = {};
  for (const f of files) sources[`${dir}/${f}`] = { content: fs.readFileSync(path.join(root, dir, f), 'utf8') };
  const load = p => { for (const at of [p, 'node_modules/' + p]) { const full = path.join(root, at); if (fs.existsSync(full)) return { contents: fs.readFileSync(full, 'utf8') }; } return { error: 'file not found: ' + p }; };
  const out = JSON.parse(solc.compile(JSON.stringify({ language: 'Solidity', sources, settings }), { import: load }));
  const notes = (out.errors || []).filter(e => e.severity === 'error' || !/@openzeppelin/.test(e.formattedMessage));
  if (notes.some(e => e.severity === 'error')) throw Error(notes.map(e => e.formattedMessage).join('\n'));
  notes.forEach(e => console.warn(e.formattedMessage));
  const all = {};
  for (const list of Object.values(out.contracts)) for (const [name, c] of Object.entries(list)) if (c.evm.bytecode.object) all[name] = { abi: c.abi, code: '0x' + c.evm.bytecode.object, size: c.evm.deployedBytecode.object.length / 2 };
  return all;
}
module.exports = { compile, settings };
if (require.main === module) for (const [n, c] of Object.entries(compile())) console.log(n.padEnd(14), c.size, 'bytes on-chain,', (c.code.length - 2) / 2, 'bytes to deploy');
