// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
/// @dev TEST ONLY: malformed executable-prefix negative without changing ModelStore.
contract RawRuntimeStore {
    constructor(bytes memory runtime) {
        assembly { return(add(runtime, 0x20), mload(runtime)) }
    }
}
