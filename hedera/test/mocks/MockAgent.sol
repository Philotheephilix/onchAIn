// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
/// @dev Local contract agent fixture for authorized reentrancy testing, never production.
contract MockAgent {
    function forward(address target,bytes calldata data) external returns(bytes memory) {
        (bool ok,bytes memory result)=target.call(data);
        if(!ok) assembly { revert(add(result,32),mload(result)) }
        return result;
    }
}
