// Copies the drawings from src/art.js into contracts/FleaArt.sol.
const fs = require('fs'), path = require('path'), A = require('../src/art.js');
const q = s => { if (/[^\x20-\x7e]/.test(s) || s.includes("'") || s.includes('\\')) throw Error('not a Solidity string: ' + s.slice(0, 60)); return `'${s}'`; };
const pick = (name, list, note) => `    /// ${note}\n    function ${name}(uint256 i) private pure returns (string memory) {\n`
  + list.slice(0, -1).map((s, i) => `        if (i == ${i}) return ${q(s)};`).join('\n') + `\n        return ${q(list.at(-1))};\n    }\n`;
// The body has holes for colours: take the markup from JS and cut it at the marks, so both drawings stay the same.
const marks = { '~M': 'k.mid', '~L': 'k.light', '~D': 'k.dark' };
const cut = s => {
  const list = s.split(/(~[MLD])/).filter(Boolean).map(x => marks[x] || q(x)), half = [];
  while (list.length) half.push(list.splice(0, 6)); // a long concat does not fit the stack, so six at a time
  return half.map(h => half.length > 1 ? `string.concat(${h.join(', ')})` : h.join(',\n            ')).join(',\n            ');
};
const [m, l, d] = ['~M', '~L', '~D'], O = 'fill="none" stroke-width=';
const parts = {
  legs: `<path ${O}"14" d="${A.LEGS}"/><path fill="none" stroke="${d}" stroke-width="5" d="${A.LEGS}"/><path fill="none" d="${A.HAIRS}"/><path fill="${m}" d="${A.BODY}"/><path fill="${l}" stroke="none" d="${A.BELLY}"/><path fill="none" stroke="${d}" stroke-width="4" d="${A.RINGS}"/>`,
  thigh: `<path ${O}"15" d="${A.SHIN}"/><path fill="none" stroke="${m}" stroke-width="6" d="${A.SHIN}"/><path fill="${m}" d="${A.THIGH}"/>`,
  head: `"/><circle cx="160" cy="97" r="36" fill="${m}"/><path fill="${l}" stroke="none" d="M135 116c10 16 34 18 48 4-14 5-32 5-48-4z"/>`,
};
const out = `// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {IFleaArt, Look} from "./Fleas.sol";

/// @title The flea picture, drawn fully on-chain.
/// @dev Generated from src/art.js by "node tools/build.js". Edit the drawings there, not here.
contract FleaArt is IFleaArt {
    using Strings for uint256;

    uint256 private constant ITEMS = ${A.FABRICS.length};

    struct Skin {
        string mid;
        string light;
        string dark;
    }

    function tokenURI(Look calldata f) external pure returns (string memory) {
        bytes memory json = abi.encodePacked(
            '{"name":"', _nick(f.nick), ' #', f.id.toString(),
            '","description":"A flea that lives on other people\\'s NFTs. Once a day it jumps to the next number or to another NFT in the same wallet, and every new collection dresses it in something new.","attributes":[',
            _traits(f), '],"image":"data:image/svg+xml;base64,', Base64.encode(bytes(image(f))), '"}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(json));
    }

    function image(Look calldata f) public pure returns (string memory) {
        uint256 place = f.col % ITEMS;
        string memory defs;
        for (uint256 i; i < ITEMS; ++i) if (i == place || _has(f.wears, i)) defs = string.concat(defs, _tile(i));
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs>', defs, '</defs><path fill="url(#f', place.toString(),
            ')" d="M0 0h300v300H0z"/>', ${q(A.FRAME[0])}, _flea(f.dna, f.wears),
            ${q(A.FRAME[1])}, _nick(f.nick), ' #', f.id.toString(), ${q(A.FRAME[2])}
        );
    }

    function _flea(uint256 dna, uint256 wears) private pure returns (string memory) {
        return string.concat(
            '<g stroke-linecap="round" stroke-linejoin="round" stroke="${A.D}" stroke-width="5">',
            ${q(A.HALO)},
            '<use href="#b" stroke="#fff6e6" stroke-width="19"/><g id="b">', _body(dna, wears), '</g></g>'
        );
    }

    function _body(uint256 dna, uint256 w) private pure returns (string memory) {
        Skin memory k = _skin(dna % 32 == 31 ? 7 : dna % 7);
        string memory s = string.concat(_it(w, 2), _legs(k), _it(w, 0), _thigh(k));
        s = string.concat(s, _it(w, 3), _it(w, 4), _it(w, 7));
        s = string.concat(s, _head(k, (dna >> 5) % 3), _eyes((dna >> 8) % 3));
        s = string.concat(s, '<path fill="#ff8fa3" d="', _mouth((dna >> 11) % 3), '"/>');
        return string.concat(s, _it(w, 1), _it(w, 6), _it(w, 5));
    }

    function _legs(Skin memory k) private pure returns (string memory) {
        return string.concat(
            ${cut(parts.legs)}
        );
    }

    function _thigh(Skin memory k) private pure returns (string memory) {
        return string.concat(
            ${cut(parts.thigh)}
        );
    }

    function _head(Skin memory k, uint256 feelers) private pure returns (string memory) {
        return string.concat(
            '<path fill="none" d="', _feelers(feelers),
            ${cut(parts.head)}
        );
    }

    function _it(uint256 wears, uint256 i) private pure returns (string memory) {
        return _has(wears, i) ? _item(i) : "";
    }

    function _has(uint256 wears, uint256 i) private pure returns (bool) {
        return (wears >> i) & 1 == 1;
    }

    function _traits(Look calldata f) private pure returns (string memory) {
        uint256 n;
        for (uint256 i; i < 64; ++i) n += (f.wears >> i) & 1;
        return string.concat(
            _number("Items", n), ",", _number("Jumps", f.jumps), ",", _number("Rides", f.rides), ',{"trait_type":"Lives on","value":"',
            _fabric(f.col % ITEMS), '"},', _number("Patch number", f.num), _worn(f.wears)
        );
    }

    function _worn(uint256 wears) private pure returns (string memory s) {
        for (uint256 i; i < ITEMS; ++i) if (_has(wears, i)) s = string.concat(s, ',{"trait_type":"Wears","value":"', _wear(i), '"}');
    }

    function _number(string memory what, uint256 n) private pure returns (string memory) {
        return string.concat('{"trait_type":"', what, '","value":', n.toString(), "}");
    }

    function _nick(bytes32 b) private pure returns (string memory s) {
        uint256 n;
        while (n < 32 && b[n] != 0) ++n;
        bytes memory out = new bytes(n);
        for (uint256 i; i < n; ++i) out[i] = b[i];
        s = string(out);
    }

${pick('_fabric', A.FABRICS.map(f => f.en[0]), 'Fabrics.')}
${pick('_wear', A.FABRICS.map(f => f.en[1]), 'Items.')}
    function _skin(uint256 i) private pure returns (Skin memory) {
${A.SKINS.slice(0, -1).map((s, i) => `        if (i == ${i}) return Skin(${s.map(q).join(', ')});`).join('\n')}
        return Skin(${A.SKINS.at(-1).map(q).join(', ')});
    }

${pick('_feelers', A.FEELERS, 'Feelers.')}
${pick('_eyes', A.EYES, 'Eyes.')}
${pick('_mouth', A.MOUTHS, 'Mouths.')}
${pick('_tile', A.FABRICS.map(f => f.tile), 'Fabric pattern.')}
${pick('_item', A.FABRICS.map(f => A.ITEMS[f.item]), 'The item made of that fabric.')}}
`;
fs.writeFileSync(path.join(__dirname, '../contracts/FleaArt.sol'), out);
console.log('contracts/FleaArt.sol', (out.length / 1024).toFixed(0) + ' KB');
