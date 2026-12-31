// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Fleas, Rules} from "./Fleas.sol";
import {FleaArt} from "./FleaArt.sol";

/// Launches the whole game with one signature: the art and the game itself.
/// Whoever signs becomes the owner. Hatching is free, there are 500 fleas plus 500 for visited wallets.
contract Launch {
    Fleas public immutable game;

    constructor(string memory name, string memory symbol, uint256 wait, address[] memory collections) {
        game = new Fleas(name, symbol, msg.sender, new FleaArt(), collections, Rules(wait, 0, 500, 500));
    }
}
