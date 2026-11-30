// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract VoltSwapDEX is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    uint256 public totalLiquidity;
    mapping(address => uint256) public liquidity;

    event LiquidityInitialized(address indexed provider, uint256 ethAmount, uint256 tokenAmount, uint256 lpMinted);
    event EthToTokenSwap(address indexed swapper, uint256 ethInput, uint256 tokenOutput);
    event TokenToEthSwap(address indexed swapper, uint256 tokenInput, uint256 ethOutput);

    error AlreadyInitialized();
    error InvalidAmount();
    error InsufficientReserves();
    error EthTransferFailed();

    constructor(address tokenAddr) {
        token = IERC20(tokenAddr);
    }

    function init(uint256 tokenAmount) external payable nonReentrant returns (uint256 lpMinted) {
        if (totalLiquidity != 0) revert AlreadyInitialized();
        if (msg.value == 0 || tokenAmount == 0) revert InvalidAmount();
        lpMinted = msg.value;
        totalLiquidity = lpMinted;
        liquidity[msg.sender] = lpMinted;
        token.safeTransferFrom(msg.sender, address(this), tokenAmount);
        emit LiquidityInitialized(msg.sender, msg.value, tokenAmount, lpMinted);
    }

    function getAmountOut(uint256 inputAmount, uint256 inputReserve, uint256 outputReserve)
        public
        pure
        returns (uint256)
    {
        if (inputReserve == 0 || outputReserve == 0) revert InsufficientReserves();
        uint256 inputWithFee = inputAmount * 997;
        return (inputWithFee * outputReserve) / ((inputReserve * 1000) + inputWithFee);
    }

    function getEthToVusdQuote(uint256 ethInput) external view returns (uint256) {
        if (ethInput == 0) return 0;
        return getAmountOut(ethInput, address(this).balance, token.balanceOf(address(this)));
    }

    function getVusdToEthQuote(uint256 vusdInput) external view returns (uint256) {
        if (vusdInput == 0) return 0;
        return getAmountOut(vusdInput, token.balanceOf(address(this)), address(this).balance);
    }

    function getReserves() external view returns (uint256 ethReserve, uint256 vusdReserve) {
        return (address(this).balance, token.balanceOf(address(this)));
    }

    function ethToVusd() external payable nonReentrant returns (uint256 tokenOut) {
        if (msg.value == 0) revert InvalidAmount();
        uint256 ethReserve = address(this).balance - msg.value;
        uint256 tokenReserve = token.balanceOf(address(this));
        tokenOut = getAmountOut(msg.value, ethReserve, tokenReserve);
        token.safeTransfer(msg.sender, tokenOut);
        emit EthToTokenSwap(msg.sender, msg.value, tokenOut);
    }

    function vusdToEth(uint256 tokenInput) external nonReentrant returns (uint256 ethOut) {
        if (tokenInput == 0) revert InvalidAmount();
        uint256 tokenReserve = token.balanceOf(address(this));
        uint256 ethReserve = address(this).balance;
        ethOut = getAmountOut(tokenInput, tokenReserve, ethReserve);
        token.safeTransferFrom(msg.sender, address(this), tokenInput);
        (bool ok, ) = payable(msg.sender).call{value: ethOut}("");
        if (!ok) revert EthTransferFailed();
        emit TokenToEthSwap(msg.sender, tokenInput, ethOut);
    }
}
