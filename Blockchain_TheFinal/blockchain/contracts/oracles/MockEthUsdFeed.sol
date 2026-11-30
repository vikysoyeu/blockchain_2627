// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IAggregatorV3} from "../interfaces/IAggregatorV3.sol";

contract MockEthUsdFeed is IAggregatorV3, Ownable {
    uint8 public constant override decimals = 8;
    int256 private _answer;
    uint80 private _roundId;
    uint256 private _updatedAt;

    event AnswerUpdated(int256 indexed current, uint256 indexed roundId, uint256 updatedAt);

    error InvalidPrice();

    constructor(int256 initialAnswer, address initialOwner) Ownable(initialOwner) {
        if (initialAnswer <= 0) revert InvalidPrice();
        _answer = initialAnswer;
        _roundId = 1;
        _updatedAt = block.timestamp;
    }

    function updateAnswer(int256 newAnswer) external onlyOwner {
        if (newAnswer <= 0) revert InvalidPrice();
        _answer = newAnswer;
        _roundId += 1;
        _updatedAt = block.timestamp;
        emit AnswerUpdated(newAnswer, _roundId, _updatedAt);
    }

    function latestRoundData() external view override returns (uint80, int256, uint256, uint256, uint80) {
        return (_roundId, _answer, _updatedAt, _updatedAt, _roundId);
    }
}
