// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @title ModelStore - SSTORE2 code storage for binary model payload
/// @notice Constructor deploys payload as runtime code with STOP prefix.
///         The resulting contract is immutable data, not executable logic.
contract ModelStore {
    /// @dev Constructor receives payload bytes and returns STOP + payload as runtime code.
    ///      Uses CREATE-time code return: the runtime code IS the data.
    constructor(bytes memory payload) {
        // Runtime code = 0x00 (STOP) || payload
        bytes memory runtime = abi.encodePacked(hex"00", payload);
        assembly {
            return(add(runtime, 0x20), mload(runtime))
        }
    }
}
