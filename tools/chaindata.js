// What the site needs to know about the contracts: launch bytecode, function selectors, errors and resident addresses.
const { ethers } = require('ethers'), { compile } = require('./compile.js');
module.exports = () => {
  const C = compile(), pick = (name, list) => Object.fromEntries(list.map(f => [f, new ethers.Interface(C[name].abi).getFunction(f).selector]));
  const F = new ethers.Interface(C.Fleas.abi), errors = {};
  F.forEachError(e => { errors[e.selector] = e.name; });
  return {
    launch: C.TestLaunch.code,
    fn: {
      ...pick('Fleas', ['info', 'quilt', 'cards', 'trailOf', 'tokenURI', 'allCollections', 'owner', 'hatch', 'hatchFree', 'jump', 'setClosed', 'closed']),
      ...pick('TestPatch', ['buy']), ...pick('TestLaunch', ['game']),
    },
    errors,
    residents: Array.from({ length: 10 }, (_, i) => '0x' + ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['string', 'uint256'], ['flea quilt resident', i])).slice(26)),
  };
};
