// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
interface I { function ownerOf(uint256) external view returns (address); }
/// @dev Never deployed. The site runs it inside eth_call to read many owners at once: 20 bytes per token, zeros if there is no owner.
contract Owners {
    constructor(address c, uint256 from, uint256 to) {
        bytes memory out = new bytes(1 + (to - from) * 20);
        uint256 p;
        assembly { p := add(out, 33) }
        for (uint256 i = from; i < to; ++i) {
            (bool ok, bytes memory r) = c.staticcall(abi.encodeWithSelector(0x6352211e, i));
            uint256 a = ok && r.length >= 32 ? uint256(bytes32(r)) << 96 : 0;
            assembly { mstore(p, or(a, and(mload(p), 0xffffffffffffffffffffffff))) }
            p += 20;
        }
        assembly { return(add(out, 32), mload(out)) }
    }
}
