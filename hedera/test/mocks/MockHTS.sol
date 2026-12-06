// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
contract MockHTS {
    int64 public responseCode;
    uint256 public calls;
    uint256 public failAt;
    bool public revertCall;
    bool public malformed;
    mapping(address=>mapping(address=>bool)) public associated;
    function setResponseCode(int64 code) external { responseCode=code; }
    function configure(uint256 failureCall,bool shouldRevert,bool badData) external { failAt=failureCall; revertCall=shouldRevert; malformed=badData; }
    function associateToken(address account,address token) external returns(int64) {
        require(!revertCall,"HTS revert"); require(msg.sender==account,"self only");
        ++calls; int64 code=failAt==calls?int64(1):responseCode;
        if(code==22) associated[account][token]=true;
        if(malformed) assembly { return(0,0) }
        return code;
    }
}
