// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {Test} from "forge-std/Test.sol";
import {SentinelBNN} from "../src/SentinelBNN.sol";
import {ModelStore} from "../src/bnn/ModelStore.sol";
import {BinaryInference64} from "../src/bnn/BinaryInference64.sol";
import {SentinelTraceHarness} from "./SentinelTraceHarness.sol";

contract SentinelSpineTest is Test {
    bytes32 constant MODEL=0xc7c92cb7c604bada8a091dd056c2f2318978772aadc6238ce4a3e27891feb001;
    bytes32 constant SCHEMA=0xe87ed8db951b06aa9e63a5454c1511d32fb2973e89d64ec99f8cb92e623b4693;
    bytes payload;
    SentinelBNN bnn;
    function setUp() public {
        payload=vm.readFileBinary("fixtures/payload.bin");
        ModelStore store=new ModelStore(payload);
        bnn=new SentinelBNN(address(store),address(store).codehash,MODEL,SCHEMA);
    }
    function testFrozenRuntimeHashesAndTwinCode() public {
        assertEq(payload.length,9938);
        assertEq(bnn.dataContract().code.length,9939);
        assertEq(bnn.dataRuntimeHash(),0x52e0dacd9e31329e5ebc0212ad5239b173df56cf04a9d2e1eabcc29466c52dc0);
        assertEq(keccak256(payload),0xb2b1ecb47b624f9d8d3ee3382a0c55d448d6820bbbf3d74b316ba3c005243cd2);
        ModelStore second=new ModelStore(payload);
        SentinelBNN twin=new SentinelBNN(address(second),address(second).codehash,MODEL,SCHEMA);
        assertEq(address(bnn).code,address(twin).code); assertNotEq(bnn.dataContract(),twin.dataContract());
    }
    function testPythonVectors0000To0100() public { _checkVectors(0,100); }
    function testPythonVectors0100To0200() public { _checkVectors(100,200); }
    function testPythonVectors0200To0300() public { _checkVectors(200,300); }
    function testPythonVectors0300To0400() public { _checkVectors(300,400); }
    function testPythonVectors0400To0500() public { _checkVectors(400,500); }
    function testPythonVectors0500To0600() public { _checkVectors(500,600); }
    function testPythonVectors0600To0700() public { _checkVectors(600,700); }
    function testPythonVectors0700To0800() public { _checkVectors(700,800); }
    function testPythonVectors0800To0900() public { _checkVectors(800,900); }
    function testPythonVectors0900To1000() public { _checkVectors(900,1000); }
    function testPythonVectors1000To1100() public { _checkVectors(1000,1100); }
    function testPythonVectors1100To1200() public { _checkVectors(1100,1200); }
    function testPythonVectors1200To1300() public { _checkVectors(1200,1300); }
    function testPythonVectors1300To1400() public { _checkVectors(1300,1400); }
    function testPythonVectors1400To1500() public { _checkVectors(1400,1500); }
    function testPythonVectors1500To1542() public { _checkVectors(1500,1542); }
    function _checkVectors(uint256 start,uint256 end) internal {
        DifferentialVectorRunner runner=new DifferentialVectorRunner();
        SentinelTraceHarness harness=new SentinelTraceHarness();
        bytes memory rows=vm.readFileBinary("fixtures/differential.bin");
        assertEq(rows.length/82,1542);
        for(uint256 i=start;i<end;++i) {
            bytes memory row=new bytes(82);
            for(uint256 j;j<82;++j) row[j]=rows[i*82+j];
            // Each independent call keeps inference scratch memory bounded.
            runner.check{gas:15000000}(row,payload,bnn,harness);
        }
    }
    function testRejectMalformedRuntimeHashPrefixThresholdAndPadding() public {
        ModelStore shortStore=new ModelStore(hex"01");
        vm.expectRevert(); new SentinelBNN(address(shortStore),address(shortStore).codehash,MODEL,SCHEMA);
        address storeAddress=bnn.dataContract();
        vm.expectRevert(); new SentinelBNN(storeAddress,bytes32(uint256(42)),MODEL,SCHEMA);
        bytes memory badRuntime=abi.encodePacked(hex"01",payload); address bad=address(0xBAD);
        vm.etch(bad,badRuntime); vm.expectRevert(SentinelBNN.InvalidStopPrefix.selector);
        new SentinelBNN(bad,bad.codehash,MODEL,SCHEMA);
        bytes memory corrupted=payload; corrupted[9232]=0xff; corrupted[9233]=0x7f;
        ModelStore thresholdStore=new ModelStore(corrupted);
        vm.expectRevert(); new SentinelBNN(address(thresholdStore),address(thresholdStore).codehash,MODEL,SCHEMA);
        corrupted=vm.readFileBinary("fixtures/payload.bin"); corrupted[9228]=0x01;
        ModelStore paddingStore=new ModelStore(corrupted);
        vm.expectRevert(SentinelBNN.NonZeroOutputPadding.selector);
        new SentinelBNN(address(paddingStore),address(paddingStore).codehash,MODEL,SCHEMA);
    }
}

contract DifferentialVectorRunner {
    function check(bytes calldata row,bytes calldata payload,SentinelBNN bnn,SentinelTraceHarness harness) external view {
        require(row.length==82);
        bytes memory data=row;
        uint64[3] memory words;
        for(uint256 i;i<3;++i) words[i]=BinaryInference64._readUint64LE(data,i*8);
        (int32 margin,uint16 score)=bnn.evaluate(words);
        int32 expectedMargin;
        int32 expectedDot;
        uint16 expectedScore;
        assembly {
            expectedDot := signextend(3,shr(224,mload(add(data,104))))
            expectedMargin := signextend(3,shr(224,mload(add(data,108))))
            expectedScore := shr(240,mload(add(data,112)))
        }
        require(margin==expectedMargin && score==expectedScore,"Python margin/score mismatch");
        _checkTrace(data,words,payload,harness,expectedDot);
    }
    function _checkTrace(bytes memory data,uint64[3] memory words,bytes calldata payload,
        SentinelTraceHarness harness,int32 expectedDot) private pure {
        (uint64[4] memory hidden0,uint64[2] memory hidden1,int32 dot,,)=harness.trace(words,payload);
        require(dot==expectedDot,"Python output dot mismatch");
        for(uint256 i;i<4;++i) require(hidden0[i]==BinaryInference64._readUint64LE(data,24+i*8),"Python hidden0 mismatch");
        for(uint256 i;i<2;++i) require(hidden1[i]==BinaryInference64._readUint64LE(data,56+i*8),"Python hidden1 mismatch");
    }
}
