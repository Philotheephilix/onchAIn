// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
contract DemoToken is ERC20 {
    constructor(string memory n,string memory s,uint256 supply,address recipient) ERC20(n,s) { _mint(recipient,supply); }
}
