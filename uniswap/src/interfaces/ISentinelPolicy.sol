// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
interface ISentinelPolicy {
    function policyState() external view returns (uint64 version, uint64 validUntil,
        uint16 allowCutoff, bytes32 modelHash, bytes32 schemaHash);
    function isBlocked(uint256 targetChainId, uint8 subjectType, bytes32 subjectId) external view returns (bool);
}
