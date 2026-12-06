// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {Test} from "forge-std/Test.sol";
import {LocalDemoPolicy} from "../src/LocalDemoPolicy.sol";

contract ContextPolicyTest is Test {
    LocalDemoPolicy policy;
    bytes32 constant MODEL = keccak256("model");
    bytes32 constant SCHEMA = keccak256("schema");
    function setUp() public { policy = new LocalDemoPolicy(address(this), MODEL, SCHEMA); }
    function install(uint64 v, uint16 cutoff, bytes32[] memory actors, bytes32[] memory venues) internal {
        policy.installLocalPolicy(v, uint64(block.timestamp + 1000), cutoff, actors, venues);
    }
    function testFreshPolicyAndPauseFailClosed() public {
        (uint64 absent,,,,) = policy.policyState(); assertEq(absent, 0);
        install(1, 488, new bytes32[](0), new bytes32[](0));
        (uint64 version,,uint16 cutoff,bytes32 model,bytes32 schema) = policy.policyState();
        assertEq(version, 1); assertEq(cutoff, 488); assertEq(model, MODEL); assertEq(schema, SCHEMA);
        policy.setPaused(true); (version,,,,) = policy.policyState(); assertEq(version, 0);
        policy.setPaused(false); (version,,,,) = policy.policyState(); assertEq(version, 1);
    }
    function testPublisherOnly() public {
        vm.prank(address(42)); vm.expectRevert(LocalDemoPolicy.NotPublisher.selector);
        policy.setPaused(true);
        vm.prank(address(42)); vm.expectRevert(LocalDemoPolicy.NotPublisher.selector);
        install(1, 488, new bytes32[](0), new bytes32[](0));
    }
    function testCutoffVersionExpiryAndDuplicates() public {
        vm.expectRevert(LocalDemoPolicy.InvalidPolicy.selector); install(1, 489, new bytes32[](0), new bytes32[](0));
        install(1, 0, new bytes32[](0), new bytes32[](0));
        vm.expectRevert(LocalDemoPolicy.InvalidPolicy.selector); install(1, 488, new bytes32[](0), new bytes32[](0));
        vm.expectRevert(LocalDemoPolicy.InvalidPolicy.selector);
        policy.installLocalPolicy(2, uint64(block.timestamp), 488, new bytes32[](0), new bytes32[](0));
        bytes32[] memory dup = new bytes32[](2); dup[0] = bytes32(uint256(42)); dup[1] = dup[0];
        vm.expectRevert(LocalDemoPolicy.InvalidPolicy.selector); install(2, 488, dup, new bytes32[](0));
        bytes32[] memory many = new bytes32[](65);
        vm.expectRevert(LocalDemoPolicy.InvalidPolicy.selector); install(2, 488, many, new bytes32[](0));
    }
    function testReplacementAndChainSubjectSeparation() public {
        bytes32[] memory actor = new bytes32[](1); actor[0] = bytes32(uint256(42));
        install(1, 488, actor, new bytes32[](0));
        assertTrue(policy.isBlocked(block.chainid, 1, actor[0]));
        assertFalse(policy.isBlocked(block.chainid+1, 1, actor[0]));
        assertFalse(policy.isBlocked(block.chainid, 2, actor[0]));
        install(2, 400, new bytes32[](0), actor);
        assertFalse(policy.isBlocked(block.chainid, 1, actor[0]));
        assertTrue(policy.isBlocked(block.chainid, 2, actor[0]));
    }
}
