// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {SentinelTypes} from "../SentinelTypes.sol";
interface ISentinelContextRegistry {
    function register(SentinelTypes.Context calldata ctx) external returns (bytes32 contextId);
    function getContext(bytes32 contextId) external view returns (SentinelTypes.Context memory);
    function revoked(bytes32 contextId) external view returns (bool);
    function consumed(bytes32 contextId) external view returns (bool);
    function revoke(bytes32 contextId) external;
    function consume(bytes32 contextId) external;
}
