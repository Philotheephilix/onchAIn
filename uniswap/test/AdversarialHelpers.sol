// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {DemoToken} from "../src/demo/DemoToken.sol";
import {GuardedSwapRouter} from "../src/GuardedSwapRouter.sol";

contract ReentrantToken is DemoToken {
    GuardedSwapRouter private _target;
    bytes32 private _id;
    uint160 private _limit;
    bool private _armed;
    constructor() DemoToken("Malicious test only","TEST",0,address(1)) {}
    function arm(GuardedSwapRouter target,bytes32 id,uint160 limit,bool armed) external {
        _target=target; _id=id; _limit=limit; _armed=armed;
    }
    function transferFrom(address from,address to,uint256 amount) public override returns(bool) {
        if(_armed) _target.swapExactInput(_id,_limit);
        return super.transferFrom(from,to,amount);
    }
}
contract ActorForwarder {
    function forward(GuardedSwapRouter router,bytes32 id,uint160 limit) external returns(uint256) {
        return router.swapExactInput(id,limit);
    }
}
