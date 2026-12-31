// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Fleas, IFleaArt, Rules} from "../contracts/Fleas.sol";

/// A test NFT whose owner can be set to anyone.
contract Cloth {
    mapping(uint256 => address) private _of;
    function set(uint256 id, address to) external { _of[id] = to; }
    function ownerOf(uint256 id) external view returns (address) {
        require(_of[id] != address(0), "none");
        return _of[id];
    }
}

/// An odd collection that answers with nothing.
contract Mute {
    fallback() external {}
}
