// The drawings: eight fabrics, eight items and the flea itself.
// One source for both the site and the contract: tools/build.js copies these strings into contracts/FleaArt.sol.
const D = '#26336b'; // one ink for every line

const FABRICS = [
  { id: 'stripes', item: 'shirt', en: ['Stripes', 'Sailor shirt'],
    tile: `<pattern id="f0" width="24" height="24" patternUnits="userSpaceOnUse"><path fill="#cddcf3" d="M0 0h24v24H0z"/><path fill="#b9cdec" d="M0 0h24v11H0z"/></pattern>` },
  { id: 'tartan', item: 'scarf', en: ['Tartan', 'Scarf'],
    tile: `<pattern id="f1" width="48" height="48" patternUnits="userSpaceOnUse"><path fill="#f5cfd0" d="M0 0h48v48H0z"/><path fill="#e59aa2" opacity=".4" d="M0 8h48v15H0zM8 0h15v48H8z"/></pattern>` },
  { id: 'dots', item: 'balloon', en: ['Dots', 'Balloon'],
    tile: `<pattern id="f2" width="32" height="32" patternUnits="userSpaceOnUse"><path fill="#f9e7ae" d="M0 0h32v32H0z"/><g fill="#efd07a"><circle cx="8" cy="8" r="4.5"/><circle cx="24" cy="24" r="4.5"/></g></pattern>` },
  { id: 'stars', item: 'cape', en: ['Stars', 'Cape'],
    tile: `<pattern id="f3" width="40" height="40" patternUnits="userSpaceOnUse"><path fill="#d8d0f1" d="M0 0h40v40H0z"/><path fill="#bfb1e6" d="m11 2 2.6 6 6.4.6-4.8 4.3 1.4 6.4L11 16l-5.6 3.3 1.4-6.4L2 8.6 8.4 8zM31 23l2 4.5 4.9.5-3.7 3.3 1 4.9-4.2-2.6-4.2 2.6 1-4.9-3.7-3.3 4.9-.5z"/></pattern>` },
  { id: 'waves', item: 'boots', en: ['Waves', 'Boots'],
    tile: `<pattern id="f4" width="36" height="20" patternUnits="userSpaceOnUse"><path fill="#c4e8e3" d="M0 0h36v20H0z"/><path fill="none" stroke="#9fd6cf" stroke-width="4" d="M-1 13c7 0 7-7 10-7s3 7 10 7 7-7 10-7 3 7 10 7"/></pattern>` },
  { id: 'daisies', item: 'hat', en: ['Daisies', 'Hat'],
    tile: `<pattern id="f5" width="44" height="44" patternUnits="userSpaceOnUse"><path fill="#d3eac5" d="M0 0h44v44H0z"/><path stroke="#b2d79e" stroke-width="4" stroke-linecap="round" d="M12 5v14M5 12h14M7 7l10 10M17 7 7 17M33 27v14M26 34h14M28 29l10 10M38 29 28 39"/></pattern>` },
  { id: 'checks', item: 'glasses', en: ['Checks', 'Glasses'],
    tile: `<pattern id="f6" width="32" height="32" patternUnits="userSpaceOnUse"><path fill="#e6e9f1" d="M0 0h32v32H0z"/><path fill="#cfd5e4" d="M0 0h16v16H0zM16 16h16v16H16z"/></pattern>` },
  { id: 'leopard', item: 'suitcase', en: ['Leopard', 'Suitcase'],
    tile: `<pattern id="f7" width="46" height="46" patternUnits="userSpaceOnUse"><path fill="#f9dbbd" d="M0 0h46v46H0z"/><g fill="#efbd8d"><circle cx="11" cy="12" r="5.5"/><circle cx="34" cy="9" r="4"/><circle cx="25" cy="29" r="6"/><circle cx="41" cy="33" r="4"/><circle cx="8" cy="37" r="4"/></g></pattern>` },
];

// Items share the flea's 240 by 240 coordinates.
const ITEMS = {
  shirt: `<path fill="url(#f0)" d="M146 107C134 84 116 74 97 73 80 100 80 148 97 180c26 0 47-14 56-37z"/>`,
  scarf: `<path fill="url(#f1)" d="M138 124l-14 45 23 6 9-43z"/><path fill="url(#f1)" d="M126 92c4 26 23 41 52 39l-2 17c-37 4-62-17-66-47z"/>`,
  balloon: `<path fill="none" stroke-width="3" d="M50 74c-8 14 18 18 22 40"/><path fill="url(#f2)" d="M50 6c17 0 29 14 29 31 0 18-14 30-25 36l3 6H43l3-6C35 67 21 55 21 37 21 20 33 6 50 6z"/>`,
  cape: `<path fill="url(#f3)" d="M138 94C114 58 66 56 34 104 18 128 12 152 4 172c13-4 23-1 31 8 9-9 21-10 32-4 12-27 38-52 72-68z"/>`,
  boots: `<path fill="url(#f4)" d="M48 183h17v15c10 0 15 5 15 13H48zM126 182h17v15c10 0 15 5 15 13h-32zM97 184h17v15c10 0 15 5 15 13H97zM18 184h18v15c10 0 15 5 15 13H18z"/>`,
  hat: `<path fill="url(#f5)" d="M130 60c-1-27 9-43 27-44 18 0 30 12 32 36z"/><path fill="url(#f5)" d="M112 65c22 7 66 2 92-14 6 9-1 17-13 21-26 9-53 11-73 6-8-2-11-7-6-13z"/>`,
  glasses: `<path fill="none" stroke-width="13" d="M134 94l-14-3M166 91h4"/><circle cx="151" cy="93" r="15" fill="none" stroke-width="13"/><circle cx="180" cy="90" r="13" fill="none" stroke-width="12"/><circle cx="151" cy="93" r="15" fill="none" stroke="url(#f6)" stroke-width="7"/><circle cx="180" cy="90" r="13" fill="none" stroke="url(#f6)" stroke-width="6"/>`,
  suitcase: `<path fill="none" stroke-width="6" d="M176 168v-9h20v9"/><path fill="url(#f7)" d="M158 168h58v42h-58z"/><path fill="none" d="M171 168v42M203 168v42"/>`,
};

// Body colours: main, light, dark. The last one is the rare golden flea.
const SKINS = [
  ['#e08a5f', '#f5c3a5', '#b3633c'], ['#a98bd0', '#d3c0ea', '#7d5fa8'], ['#8893b5', '#bcc4da', '#616c90'], ['#e67f78', '#f7bdb7', '#b85750'],
  ['#b58a6b', '#dcc0a9', '#8a6347'], ['#6fa6d6', '#b5d3ee', '#467db0'], ['#dd7fa0', '#f4bccd', '#ac5677'], ['#e8b93e', '#fae3a0', '#b48a1c'],
];
const FEELERS = [
  'M147 66c-3-14-9-22-19-27M170 64c2-14 9-22 20-26',
  'M148 66c2-13-1-24-9-32M169 64c6-10 15-14 26-12',
  'M146 67c-9-8-19-11-30-9M170 64c0-13 4-24 12-32',
];
const EYES = [
  `<circle cx="151" cy="93" r="12.5" fill="#fff"/><circle cx="180" cy="90" r="10.5" fill="#fff"/><g fill="#26336b" stroke="none"><circle cx="155" cy="94" r="6"/><circle cx="183" cy="91" r="5.2"/></g>`,
  `<circle cx="151" cy="93" r="12.5" fill="#fff"/><circle cx="180" cy="90" r="10.5" fill="#fff"/><g fill="#26336b" stroke="none"><path d="M138 92a13 13 0 0 1 26 0zM169 89a11 11 0 0 1 22 0z" opacity=".55"/><circle cx="154" cy="97" r="5.5"/><circle cx="182" cy="94" r="4.8"/></g>`,
  `<circle cx="150" cy="92" r="14.5" fill="#fff"/><circle cx="180" cy="91" r="9" fill="#fff"/><g fill="#26336b" stroke="none"><circle cx="153" cy="92" r="4.5"/><circle cx="182" cy="91" r="4"/></g>`,
];
const MOUTHS = [
  'M156 114c5 6 14 6 20-1',
  'M158 115c5 2 11 1 16-2',
  'M157 112c1 11 15 11 17-1z',
];
const LEGS = 'M106 150 50 76l6 126M110 160l-7 18 3 25M130 158l8 18-3 25M146 138l22 10 14 16'; // far hind leg, two middle legs, an arm
const THIGH = 'M13 91l61 68c18 18 45-6 29-27L29 78C20 70 6 80 13 91z'; // near hind leg: the knee sits above the back
const SHIN = 'M20 86l7 117';
const BODY = 'M144 104C134 82 108 68 84 74 54 81 38 108 41 136c3 24 24 43 50 44 30 0 54-16 62-43z';
const BELLY = 'M52 148c8 17 22 25 42 24 20-1 38-11 50-27-15 13-31 19-49 17-18-1-32-6-43-14z';

const look = dna => ({ skin: SKINS[dna % 32 === 31 ? 7 : dna % 7], feelers: (dna >>> 5) % 3, eyes: (dna >>> 8) % 3, mouth: (dna >>> 11) % 3 });
const has = (wears, i) => (wears >>> i) & 1;

// The whole flea without the light border. wears: one bit per item.
function body(dna, wears) {
  const k = look(dna), [mid, light, dark] = k.skin, it = i => has(wears, i) ? ITEMS[FABRICS[i].item] : '';
  return it(2)
    + `<path fill="none" stroke-width="14" d="${LEGS}"/><path fill="none" stroke="${dark}" stroke-width="5" d="${LEGS}"/>`
    + `<path fill="${mid}" d="${BODY}"/><path fill="${light}" stroke="none" d="${BELLY}"/>`
    + it(0)
    + `<path fill="none" stroke-width="15" d="${SHIN}"/><path fill="none" stroke="${mid}" stroke-width="6" d="${SHIN}"/><path fill="${mid}" d="${THIGH}"/>`
    + it(3) + it(4) + it(7)
    + `<path fill="none" d="${FEELERS[k.feelers]}"/>`
    + `<circle cx="160" cy="97" r="36" fill="${mid}"/><path fill="${light}" stroke="none" d="M135 116c10 16 34 18 48 4-14 5-32 5-48-4z"/>`
    + EYES[k.eyes] + `<path fill="#f2949c" d="${MOUTHS[k.mouth]}"/>`
    + it(1) + it(6) + it(5);
}
// A light border under the flea keeps it readable on any fabric.
const HALO = `<path fill="none" stroke="#fff" stroke-width="22" d="${LEGS}${SHIN}"/>`;
const flea = (dna, wears, id = 'b') => `<g stroke-linecap="round" stroke-linejoin="round" stroke="${D}" stroke-width="5">${HALO}`
  + `<use href="#${id}" stroke="#fff" stroke-width="13"/><g id="${id}">${body(dna, wears)}</g></g>`;
const defs = list => list.map(i => FABRICS[i].tile).join('');

// The NFT picture: the fabric the flea sits on right now, the flea and a name tag.
function picture({ id, nick, dna, wears, col }) {
  const place = col % FABRICS.length, need = FABRICS.map((_, i) => i).filter(i => i === place || has(wears, i));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs>${defs(need)}</defs>`
    + `<path fill="url(#f${place})" d="M0 0h300v300H0z"/>` + FRAME[0] + flea(dna, wears) + FRAME[1]
    + `${nick} #${id}` + FRAME[2];
}
const FRAME = [
  `<g transform="translate(32 22)">`,
  `</g><text x="150" y="276" text-anchor="middle" font-family="Verdana,DejaVu Sans,sans-serif" font-weight="700" font-size="18" fill="${D}">`,
  `</text></svg>`,
];
module.exports = { FABRICS, ITEMS, SKINS, FEELERS, EYES, MOUTHS, LEGS, THIGH, SHIN, BODY, BELLY, HALO, FRAME, D, look, has, body, flea, defs, picture };
