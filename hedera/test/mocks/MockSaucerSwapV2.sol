// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ISaucerSwapV2} from "../../contracts/interfaces/ISaucerSwapV2.sol";
import {MockERC20} from "./MockERC20.sol";
contract MockSaucerSwapV2 is ISaucerSwapV2 {
    MockERC20 public immutable input;
    MockERC20 public immutable output;
    uint8 public mode;
    address public callbackTarget;
    bytes public callbackData;
    bytes4 public callbackError;
    uint256 public swaps;
    bytes public lastPath;
    address public lastRecipient;
    uint256 public lastDeadline;
    constructor(address i,address o) { input=MockERC20(i); output=MockERC20(o); }
    function configure(uint8 m,address target,bytes calldata data) external { mode=m; callbackTarget=target; callbackData=data; }
    function exactInput(ExactInputParams calldata p) external payable returns(uint256 amountOut) {
        require(msg.value==0 && p.deadline>=block.timestamp && p.path.length==43,"params");
        require(keccak256(p.path)==keccak256(abi.encodePacked(address(input),uint24(3000),address(output))),"route");
        require(p.recipient==msg.sender,"recipient");
        if(mode==1) revert("router failure");
        ++swaps; lastPath=p.path; lastRecipient=p.recipient; lastDeadline=p.deadline;
        uint256 debit=mode==2?p.amountIn-1:p.amountIn;
        require(input.transferFrom(msg.sender,address(this),debit));
        amountOut=p.amountIn*2;
        if(mode==6) {
            (bool ok,bytes memory data)=callbackTarget.call(callbackData);
            require(!ok,"callback bypass");
            if(data.length>=4) { bytes4 selector; assembly { selector := mload(add(data,32)) } callbackError=selector; }
        }
        if(mode!=3) require(output.transfer(p.recipient,mode==5?1:amountOut));
        if(mode==4) ++amountOut;
    }
}
