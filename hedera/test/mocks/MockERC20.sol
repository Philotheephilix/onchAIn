// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
contract MockERC20 {
    mapping(address=>uint256) public balanceOf;
    mapping(address=>mapping(address=>uint256)) public allowance;
    bool public falseApprove;
    bool public noReturn;
    uint256 public transferTax;
    function configure(bool failApprove, bool emptyReturn, uint256 tax) external { falseApprove=failApprove; noReturn=emptyReturn; transferTax=tax; }
    function mint(address to,uint256 amount) external { balanceOf[to]+=amount; }
    function approve(address spender,uint256 amount) external returns(bool) {
        if(falseApprove) return false;
        allowance[msg.sender][spender]=amount;
        if(noReturn) assembly { return(0,0) }
        return true;
    }
    function transfer(address to,uint256 amount) external returns(bool) { _transfer(msg.sender,to,amount); return true; }
    function transferFrom(address from,address to,uint256 amount) external returns(bool) {
        require(allowance[from][msg.sender]>=amount,"allowance"); allowance[from][msg.sender]-=amount;
        _transfer(from,to,amount); return true;
    }
    function _transfer(address from,address to,uint256 amount) private {
        require(balanceOf[from]>=amount,"balance"); balanceOf[from]-=amount;
        balanceOf[to]+=amount-(amount*transferTax/10000);
    }
}
