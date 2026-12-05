// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @notice Canonical Sentinel tuples. Synthetic admission is not market-data truth.
library SentinelTypes {
    struct Context {
        uint256 chainId;
        address actor;
        address adapter;
        bytes32 venueId;
        bool zeroForOne;
        uint256 amountIn;
        uint256 minAmountOut;
        uint64 expiresAt;
        uint64 nonce;
        uint64[3] words;
        bytes32 modelHash;
        bytes32 schemaHash;
    }
    struct BlockedSubject {
        uint256 targetChainId;
        uint8 subjectType;
        bytes32 subjectId;
    }
    struct PolicySnapshot {
        bytes32 modelHash;
        bytes32 schemaHash;
        uint64 version;
        uint64 validUntil;
        uint16 allowCutoff;
        BlockedSubject[] blocked;
    }
    struct EvaluationEvidence {
        bytes32 evidenceId;
        bytes32 contextId;
        bytes32 inputHash;
        bytes32 modelHash;
        bytes32 schemaHash;
        uint64 policyVersion;
        address actor;
        int32 margin;
        uint16 score;
        uint8 status;
        uint8 provenance;
        bytes32 sourceTxHash;
    }
}
