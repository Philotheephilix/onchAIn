// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
interface ISentinelBNN {
    function evaluate(uint64[3] calldata words) external view returns (int32 margin, uint16 score);
    function modelHash() external view returns (bytes32);
    function schemaHash() external view returns (bytes32);
    function dataContract() external view returns (address);
    function dataRuntimeHash() external view returns (bytes32);
}
