// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @notice HTS token-association helper for HederaRiskExecutor route setup.
/// @dev Low-level call to HTS precompile at 0x167; int64 response code 22 required.
library ExecutorTokenAssociation {
    /// @dev Associate caller contract with a single HTS token via precompile.
    ///      Returns true only when precompile returns int64 response code 22.
    ///      Returns false on revert, malformed return, or any non-22 code.
    function associate(address token) internal returns (bool) {
        address hts = address(0x167);
        (bool success, bytes memory result) = hts.call(
            abi.encodeWithSignature("associateToken(address,address)", address(this), token)
        );
        if (!success) return false;
        if (result.length < 32) return false;
        int64 code = abi.decode(result, (int64));
        return code == 22;
    }
}
