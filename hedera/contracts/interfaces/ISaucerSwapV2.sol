// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
/// @notice SaucerSwap V2 token-to-token ABI; unlike Router02 this tuple includes deadline.
interface ISaucerSwapV2 {
    struct ExactInputParams {
        bytes path;
        address recipient;
        uint256 deadline;
        uint256 amountIn;
        uint256 amountOutMinimum;
    }
    function exactInput(ExactInputParams calldata params) external payable returns(uint256 amountOut);
}
