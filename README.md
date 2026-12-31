# Fleas

A flea is an NFT that lives on other people's NFTs. Once a day it jumps to a new one, and every new fabric dresses it in something else. Collect all eight items.

Fleas is on the Ink testnet right now. It is free and uses test ETH only.

## How it plays

- The quilt is made of NFTs. Each row is a collection, each patch is one NFT, and the button on it shows whose wallet it is in.
- Once a day your flea can jump to the patch next door in the same row, or to any patch with the same button.
- Every fabric gives its own item, but every owner gives only one. A jump changes the fabric or the owner, never both, so each new item takes at least two jumps and some planning.
- When a patch is sold, the flea on it moves to the new owner for free.
- If someone's flea jumps onto your patch, you can hatch your own flea once for free.

A day lasts 30 seconds on the testnet, so you can dress a whole flea in about ten minutes. The picture and the whole route of every flea are stored on-chain. There is also a practice mode in the browser, with no wallet at all.

Fleas never move anyone's NFTs and never ask for approvals: the contract only checks who owns what. It is a test version, the contracts are not audited, and there is no token.

## What is inside

| File | What it is |
|---|---|
| `fleas.html` | The whole site in one file: practice without a wallet and the game on the Ink testnet |
| `contracts/Fleas.sol` | The game itself: fleas, jumps, items, the diary |
| `contracts/FleaArt.sol` | The NFT picture, drawn on-chain. Generated from `src/art.js` |
| `contracts/TestQuilt.sol` | A practice quilt and a one-signature launch, for the testnet only |
| `src/` | Site sources: drawings, rules, words, screen, network |
| `test/` | Checks for the rules and the contracts |

## Put the site online

1. Create a public repository on GitHub and upload `fleas.html`.
2. Open Settings, then Pages. Under "Build and deployment" choose "Deploy from a branch", pick `main` and `/ (root)`, press Save.
3. In a minute or two the site opens at `https://name.github.io/repository/fleas.html`.

For a shorter address rename the file to `index.html` on GitHub. If you open the file straight from your computer, practice works but the wallet does not: wallets only connect to sites with an address.

## Launch a game on the Ink testnet

The "Play on Ink" section has three steps: connect a wallet, get test ETH, press "Launch on testnet". One signature is enough, and your wallet becomes the owner of the game. One game has room for 300 fleas plus 700 free ones. When it is full, launch another.

After the launch press "Copy link for friends". To make the site open your game without the long link, find `const GAME = '';` in `fleas.html` and put the game address between the quotes.

## Change and check

You need Node.js 22 or newer.

```
npm install
npm test
npm run build
```

- Words: `src/text.js`.
- The flea, fabrics and items: `src/art.js`. After an edit `npm run build` updates both the site and the on-chain picture.
- Rules: `src/rules.js` for the site, `contracts/Fleas.sol` for the chain. The tests check that they match.

## Before mainnet

- Real collections instead of the practice quilt, and one item drawn for each. The list is set at launch. You can add a collection later but never remove one.
- A new view of the quilt: real collections have thousands of numbers, not nine.
- A 20-hour day, the price and the number of fleas. None of these can be changed after launch.
- Free fleas can be farmed by someone with many wallets. The total is capped, but decide whether a visit should count only from fleas with a few items.
- The game address goes straight into the code, and reading `?game=` from the link goes away, so nobody can slip in another contract.
- A review of the contracts by someone else. Tests do not replace it.
