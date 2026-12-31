// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Fleas, Rules} from "./Fleas.sol";
import {FleaArt} from "./FleaArt.sol";

/// A practice collection for the test network: nine patches of one fabric.
/// Owners change by the clock, as if someone kept buying the patches. On mainnet real collections take its place.
contract TestPatch {
    uint256 public constant SIZE = 9;
    uint256 public constant RESIDENTS = 10;
    uint256 public constant PERIOD = 45 minutes; // how often a patch changes its owner

    string public name;
    string public constant symbol = "PATCH";
    uint256 private immutable _seed;
    mapping(uint256 id => address) private _bought;

    event Transfer(address indexed from, address indexed to, uint256 indexed id);

    constructor(string memory name_, uint256 seed) {
        name = name_;
        _seed = seed;
    }

    /// Made-up residents: nobody has the keys to these addresses.
    function resident(uint256 i) public pure returns (address) {
        return address(uint160(uint256(keccak256(abi.encode("flea quilt resident", i)))));
    }

    function ownerOf(uint256 id) public view returns (address) {
        require(id > 0 && id <= SIZE, "no such patch");
        if (_bought[id] != address(0)) return _bought[id];
        uint256 turn = (block.timestamp + uint256(keccak256(abi.encode(_seed, id))) % PERIOD) / PERIOD;
        return resident(uint256(keccak256(abi.encode(_seed, id, turn))) % RESIDENTS);
    }

    /// Buy any patch. It is free because this is a test network.
    function buy(uint256 id) external {
        address from = ownerOf(id);
        _bought[id] = msg.sender;
        emit Transfer(from, msg.sender, id);
    }
}

/// Launches a test game with one signature: eight fabrics, the art and the game itself.
contract TestLaunch {
    Fleas public immutable game;

    constructor(string memory name, string memory symbol, uint256 wait) {
        string[8] memory fabric = ["Stripes", "Tartan", "Dots", "Stars", "Waves", "Daisies", "Checks", "Leopard"];
        address[] memory list = new address[](8);
        for (uint256 i; i < 8; ++i) {
            uint256 seed = uint256(keccak256(abi.encode(block.prevrandao, block.number, msg.sender, i)));
            list[i] = address(new TestPatch(fabric[i], seed));
        }
        game = new Fleas(name, symbol, msg.sender, new FleaArt(), list, Rules(wait, 0, 300, 700));
    }
}
