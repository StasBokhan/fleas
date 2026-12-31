// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Base64} from "@openzeppelin/contracts/utils/Base64.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {IFleaArt, Look} from "./Fleas.sol";

/// @title The flea picture, drawn fully on-chain.
/// @dev Generated from src/art.js by "node tools/build.js". Edit the drawings there, not here.
contract FleaArt is IFleaArt {
    using Strings for uint256;

    uint256 private constant ITEMS = 8;

    struct Skin {
        string mid;
        string light;
        string dark;
    }

    function tokenURI(Look calldata f) external pure returns (string memory) {
        bytes memory json = abi.encodePacked(
            '{"name":"', _nick(f.nick), ' #', f.id.toString(),
            '","description":"A flea that lives on other people\'s NFTs. Once a day it jumps to the next number or to another NFT in the same wallet, and every new collection dresses it in something new.","attributes":[',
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
            ')" d="M0 0h300v300H0z"/>', '<path fill="none" stroke="#fff6e6" stroke-width="5" stroke-dasharray="16 11" stroke-linecap="round" d="M13 13h274v274H13z"/><g transform="translate(26 8)">', _flea(f.dna, f.wears),
            '</g><path fill="#fff6e6" stroke="#2b0716" stroke-width="4" stroke-linejoin="round" d="M30 247h240v36H30z"/><text x="150" y="271" text-anchor="middle" font-family="Verdana,DejaVu Sans,sans-serif" font-weight="700" font-size="17" fill="#4b0d26">', _nick(f.nick), ' #', f.id.toString(), '</text></svg>'
        );
    }

    function _flea(uint256 dna, uint256 wears) private pure returns (string memory) {
        return string.concat(
            '<g stroke-linecap="round" stroke-linejoin="round" stroke="#2b0716" stroke-width="5">',
            '<path fill="none" stroke="#fff6e6" stroke-width="28" d="M106 150 50 76l6 126M110 160l-7 18 3 25M130 158l8 18-3 25M146 138l22 10 14 16M20 86l7 117"/>',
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
            string.concat('<path fill="none" stroke-width="14" d="M106 150 50 76l6 126M110 160l-7 18 3 25M130 158l8 18-3 25M146 138l22 10 14 16"/><path fill="none" stroke="', k.dark, '" stroke-width="5" d="M106 150 50 76l6 126M110 160l-7 18 3 25M130 158l8 18-3 25M146 138l22 10 14 16"/><path fill="none" d="M60 80l-6-14M76 71l-3-15M94 69l2-15M112 74l7-13"/><path fill="', k.mid, '" d="M144 104C134 82 108 68 84 74 54 81 38 108 41 136c3 24 24 43 50 44 30 0 54-16 62-43z"/><path fill="', k.light),
            string.concat('" stroke="none" d="M52 148c8 17 22 25 42 24 20-1 38-11 50-27-15 13-31 19-49 17-18-1-32-6-43-14z"/><path fill="none" stroke="', k.dark, '" stroke-width="4" d="M66 84c-12 26-11 60 2 88M90 75c-13 30-12 72 4 104M116 80c-11 28-6 64 10 90"/>')
        );
    }

    function _thigh(Skin memory k) private pure returns (string memory) {
        return string.concat(
            '<path fill="none" stroke-width="15" d="M20 86l7 117"/><path fill="none" stroke="',
            k.mid,
            '" stroke-width="6" d="M20 86l7 117"/><path fill="',
            k.mid,
            '" d="M13 91l61 68c18 18 45-6 29-27L29 78C20 70 6 80 13 91z"/>'
        );
    }

    function _head(Skin memory k, uint256 feelers) private pure returns (string memory) {
        return string.concat(
            '<path fill="none" d="', _feelers(feelers),
            '"/><circle cx="160" cy="97" r="36" fill="',
            k.mid,
            '"/><path fill="',
            k.light,
            '" stroke="none" d="M135 116c10 16 34 18 48 4-14 5-32 5-48-4z"/>'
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

    /// Fabrics.
    function _fabric(uint256 i) private pure returns (string memory) {
        if (i == 0) return 'Stripes';
        if (i == 1) return 'Tartan';
        if (i == 2) return 'Dots';
        if (i == 3) return 'Stars';
        if (i == 4) return 'Waves';
        if (i == 5) return 'Daisies';
        if (i == 6) return 'Checks';
        return 'Leopard';
    }

    /// Items.
    function _wear(uint256 i) private pure returns (string memory) {
        if (i == 0) return 'Sailor shirt';
        if (i == 1) return 'Scarf';
        if (i == 2) return 'Balloon';
        if (i == 3) return 'Cape';
        if (i == 4) return 'Boots';
        if (i == 5) return 'Hat';
        if (i == 6) return 'Glasses';
        return 'Suitcase';
    }

    function _skin(uint256 i) private pure returns (Skin memory) {
        if (i == 0) return Skin('#c96f35', '#f2b27a', '#7a3513');
        if (i == 1) return Skin('#8a4c9c', '#c993d6', '#4c2059');
        if (i == 2) return Skin('#5b647c', '#a3adc4', '#2d3347');
        if (i == 3) return Skin('#e2603a', '#ffb08f', '#8c2c12');
        if (i == 4) return Skin('#84502f', '#c79871', '#472412');
        if (i == 5) return Skin('#3286b0', '#8ccbe6', '#154a68');
        if (i == 6) return Skin('#c23350', '#f58d9f', '#6b1226');
        return Skin('#e6b325', '#fff0a8', '#87600a');
    }

    /// Feelers.
    function _feelers(uint256 i) private pure returns (string memory) {
        if (i == 0) return 'M147 66c-3-14-9-22-19-27M170 64c2-14 9-22 20-26';
        if (i == 1) return 'M148 66c2-13-1-24-9-32M169 64c6-10 15-14 26-12';
        return 'M146 67c-9-8-19-11-30-9M170 64c0-13 4-24 12-32';
    }

    /// Eyes.
    function _eyes(uint256 i) private pure returns (string memory) {
        if (i == 0) return '<circle cx="151" cy="93" r="12.5" fill="#fff"/><circle cx="180" cy="90" r="10.5" fill="#fff"/><g fill="#2b0716" stroke="none"><circle cx="155" cy="94" r="6"/><circle cx="183" cy="91" r="5.2"/></g>';
        if (i == 1) return '<circle cx="151" cy="93" r="12.5" fill="#fff"/><circle cx="180" cy="90" r="10.5" fill="#fff"/><g fill="#2b0716" stroke="none"><path d="M138 92a13 13 0 0 1 26 0zM169 89a11 11 0 0 1 22 0z" opacity=".55"/><circle cx="154" cy="97" r="5.5"/><circle cx="182" cy="94" r="4.8"/></g>';
        return '<circle cx="150" cy="92" r="14.5" fill="#fff"/><circle cx="180" cy="91" r="9" fill="#fff"/><g fill="#2b0716" stroke="none"><circle cx="153" cy="92" r="4.5"/><circle cx="182" cy="91" r="4"/></g>';
    }

    /// Mouths.
    function _mouth(uint256 i) private pure returns (string memory) {
        if (i == 0) return 'M156 114c5 6 14 6 20-1';
        if (i == 1) return 'M158 115c5 2 11 1 16-2';
        return 'M157 112c1 11 15 11 17-1z';
    }

    /// Fabric pattern.
    function _tile(uint256 i) private pure returns (string memory) {
        if (i == 0) return '<pattern id="f0" width="20" height="20" patternUnits="userSpaceOnUse"><path fill="#fff6e6" d="M0 0h20v20H0z"/><path fill="#26407f" d="M0 0h20v9H0z"/></pattern>';
        if (i == 1) return '<pattern id="f1" width="40" height="40" patternUnits="userSpaceOnUse"><path fill="#e0262f" d="M0 0h40v40H0z"/><path fill="#2b0716" opacity=".42" d="M0 6h40v13H0zM6 0h13v40H6z"/><path fill="#ffe3a0" d="M0 29h40v3H0zM29 0h3v40h-3z"/></pattern>';
        if (i == 2) return '<pattern id="f2" width="30" height="30" patternUnits="userSpaceOnUse"><path fill="#ffc928" d="M0 0h30v30H0z"/><circle cx="8" cy="8" r="5.5" fill="#d3204a"/><circle cx="23" cy="23" r="5.5" fill="#d3204a"/></pattern>';
        if (i == 3) return '<pattern id="f3" width="40" height="40" patternUnits="userSpaceOnUse"><path fill="#3a2b86" d="M0 0h40v40H0z"/><path fill="#ffd95a" d="m11 2 2.6 6 6.4.6-4.8 4.3 1.4 6.4L11 16l-5.6 3.3 1.4-6.400L2 8.6 8.4 8zM31 23l2 4.5 4.9.5-3.7 3.3 1 4.9-4.2-2.6-4.2 2.6 1-4.9-3.7-3.3 4.9-.5z"/></pattern>';
        if (i == 4) return '<pattern id="f4" width="32" height="18" patternUnits="userSpaceOnUse"><path fill="#12a0a8" d="M0 0h32v18H0z"/><path fill="none" stroke="#d6fbf6" stroke-width="4" d="M-1 12c6 0 6-7 9-7s3 7 9 7 6-7 9-7 3 7 9 7"/></pattern>';
        if (i == 5) return '<pattern id="f5" width="44" height="44" patternUnits="userSpaceOnUse"><path fill="#3f9d4b" d="M0 0h44v44H0z"/><path stroke="#fff" stroke-width="6" stroke-linecap="round" d="M12 5v14M5 12h14M7 7l10 10M17 7 7 17M33 27v14M26 34h14M28 29l10 10M38 29 28 39"/><circle cx="12" cy="12" r="4" fill="#ffc21a"/><circle cx="33" cy="34" r="4" fill="#ffc21a"/></pattern>';
        if (i == 6) return '<pattern id="f6" width="24" height="24" patternUnits="userSpaceOnUse"><path fill="#fff1dc" d="M0 0h24v24H0z"/><path fill="#5a1130" d="M0 0h12v12H0zM12 12h12v12H12z"/></pattern>';
        return '<pattern id="f7" width="46" height="46" patternUnits="userSpaceOnUse"><path fill="#f59331" d="M0 0h46v46H0z"/><g fill="#b4541a" stroke="#3b1408" stroke-width="4" stroke-dasharray="11 5"><circle cx="11" cy="12" r="6"/><circle cx="35" cy="9" r="5"/><circle cx="24" cy="29" r="6.5"/><circle cx="42" cy="34" r="5"/><circle cx="7" cy="38" r="5"/></g></pattern>';
    }

    /// The item made of that fabric.
    function _item(uint256 i) private pure returns (string memory) {
        if (i == 0) return '<path fill="url(#f0)" d="M146 107C134 84 116 74 97 73 80 100 80 148 97 180c26 0 47-14 56-37z"/>';
        if (i == 1) return '<path fill="url(#f1)" d="M138 124l-14 45 23 6 9-43z"/><path fill="url(#f1)" d="M126 92c4 26 23 41 52 39l-2 17c-37 4-62-17-66-47z"/>';
        if (i == 2) return '<path fill="none" stroke-width="3" d="M50 74c-8 14 18 18 22 40"/><path fill="url(#f2)" d="M50 6c17 0 29 14 29 31 0 18-14 30-25 36l3 6H43l3-6C35 67 21 55 21 37 21 20 33 6 50 6z"/>';
        if (i == 3) return '<path fill="url(#f3)" d="M138 94C114 58 66 56 34 104 18 128 12 152 4 172c13-4 23-1 31 8 9-9 21-10 32-4 12-27 38-52 72-68z"/>';
        if (i == 4) return '<path fill="url(#f4)" d="M48 183h17v15c10 0 15 5 15 13H48zM126 182h17v15c10 0 15 5 15 13h-32zM97 184h17v15c10 0 15 5 15 13H97zM18 184h18v15c10 0 15 5 15 13H18z"/>';
        if (i == 5) return '<path fill="url(#f5)" d="M130 60c-1-27 9-43 27-44 18 0 30 12 32 36z"/><path fill="url(#f5)" d="M112 65c22 7 66 2 92-14 6 9-1 17-13 21-26 9-53 11-73 6-8-2-11-7-6-13z"/>';
        if (i == 6) return '<path fill="none" stroke-width="13" d="M134 94l-14-3M166 91h4"/><circle cx="151" cy="93" r="15" fill="none" stroke-width="13"/><circle cx="180" cy="90" r="13" fill="none" stroke-width="12"/><circle cx="151" cy="93" r="15" fill="none" stroke="url(#f6)" stroke-width="7"/><circle cx="180" cy="90" r="13" fill="none" stroke="url(#f6)" stroke-width="6"/>';
        return '<path fill="none" stroke-width="6" d="M176 168v-9h20v9"/><path fill="url(#f7)" d="M158 168h58v42h-58z"/><path fill="none" d="M171 168v42M203 168v42"/>';
    }
}
