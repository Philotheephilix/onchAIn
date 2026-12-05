// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ISentinelContextRegistry} from "../src/interfaces/ISentinelContextRegistry.sol";
contract ContextAdapterHarness {
    error ForcedRollback();
    function consume(address registry, bytes32 id) external { ISentinelContextRegistry(registry).consume(id); }
    function consumeThenRevert(address registry, bytes32 id) external {
        ISentinelContextRegistry(registry).consume(id);
        revert ForcedRollback();
    }
}
