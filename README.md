# Fleas

A flea is an NFT that lives on other people's NFTs. Real ones: the flea sits on an NFT from one of eight collections on [Ink](https://inkonchain.com), and once a day it jumps to another.

Play: https://stasbokhan.github.io/fleas/

## How it works

- Your flea sits on somebody's NFT. The picture, the name and the wallet come straight from Ink.
- Once a day it can jump to the number next door in the same collection, or to any other NFT in the same wallet. So the route follows what people really own.
- Every collection has its own item, but each wallet gives only one. Collect all eight.
- If the NFT is sold, the flea moves to the new owner.
- If someone's flea lands on your NFT, you can hatch your own once for free.

Fleas never move anyone's NFTs and never ask for approvals: the contract only calls `ownerOf`. The flea's picture and its whole route are stored on-chain.

| Collection | Item |
|---|---|
| [Stowaways](https://explorer.inkonchain.com/token/0xc8d9d2b32f8f367fdef851328c78a59fefed01c4) | Sailor shirt |
| [Dogfers](https://explorer.inkonchain.com/token/0x0020e9b6ed7af849dcb0ba225d0ea58584f5a6a9) | Scarf |
| [INKIES](https://explorer.inkonchain.com/token/0xafbe27d27a524d631714c2a362e5fd2f8998834a) | Balloon |
| [Haunted Laundry](https://explorer.inkonchain.com/token/0x78a4ffa65e8f7cb648810776ad4cd0e71e1fb16b) | Cape |
| [Octocore](https://explorer.inkonchain.com/token/0x2bfd28383996a0717f50819d1a51bd2cea6f929d) | Boots |
| [Idle Acres](https://explorer.inkonchain.com/token/0x13c6a3ee2446eacdebfb4de51dfb58695c4fe2a6) | Hat |
| [PressINK](https://explorer.inkonchain.com/token/0x37c3f265af800d9459d5659d8ff0d0c7c4784a53) | Glasses |
| [The Holding Company](https://explorer.inkonchain.com/token/0x48587f1525c7dca5c91e2ab34808cbe081039ff3) | Suitcase |

Fleas is a fan game. It is not made or endorsed by these collections. It is a test version: the contracts are not audited and there is no token.

## What is inside

| File | What it is |
|---|---|
| `index.html` | The whole site in one file |
| `contracts/Fleas.sol` | The game: fleas, jumps, items, the route |
| `contracts/FleaArt.sol` | The NFT picture, drawn on-chain. Generated from `src/art.js` |
| `contracts/Launch.sol` | Launches everything with one signature |
| `contracts/Owners.sol` | Never deployed. Lets the site read thousands of owners in a second |
| `src/` | Site sources: drawings, rules, words, reading Ink, screen, wallet |
| `test/` | Checks for the rules and the contracts |

## Launch the game on Ink

Without a contract the site works as "try it": real NFTs, no wallet, no waiting. To launch the game itself, open the site with `?launch` at the end of the address, connect a wallet with a little ETH on Ink and press "Launch on Ink". One signature, a tiny gas fee, and your wallet becomes the owner. One game has room for 500 fleas plus 500 free ones for visited wallets.

Then find `const GAME = '';` in `src/net.js`, put the game address between the quotes and run `npm run build`.

## Change and check

You need Node.js 22 or newer.

```
npm install
npm test
npm run build
```

Words are in `src/text.js`, drawings in `src/art.js`, the list of collections in `src/world.js`.
