// What the site needs to know about the contracts: bytecode, function selectors and errors.
const { ethers } = require('ethers'), { compile } = require('./compile.js');
module.exports = () => {
  const C = compile(), pick = (name, list) => Object.fromEntries(list.map(f => [f, new ethers.Interface(C[name].abi).getFunction(f).selector]));
  const F = new ethers.Interface(C.Fleas.abi), errors = {};
  F.forEachError(e => { errors[e.selector] = e.name; });
  return {
    launch: C.Launch.code, owners: C.Owners.code, errors,
    fn: { ...pick('Fleas', ['info', 'cards', 'trailOf', 'tokenURI', 'allCollections', 'owner', 'hatch', 'hatchFree', 'jump', 'setClosed', 'doors']), ...pick('Launch', ['game']) },
  };
};
