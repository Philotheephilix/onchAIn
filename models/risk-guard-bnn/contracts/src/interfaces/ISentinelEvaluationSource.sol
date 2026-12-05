// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;
import {SentinelTypes} from "../SentinelTypes.sol";
interface ISentinelEvaluationSource {
    function getEvidence(bytes32 evidenceId) external view returns (SentinelTypes.EvaluationEvidence memory);
}
