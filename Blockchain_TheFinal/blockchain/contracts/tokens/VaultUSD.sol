// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract VaultUSD is ERC20, ERC20Permit, Ownable {
    uint256 public constant FAUCET_AMOUNT = 5_000 ether;

    event FaucetClaimed(address indexed recipient, uint256 amount);

    constructor(address initialOwner) ERC20("Vault USD", "VUSD") ERC20Permit("Vault USD") Ownable(initialOwner) {}

    function faucet() external {
        _mint(msg.sender, FAUCET_AMOUNT);
        emit FaucetClaimed(msg.sender, FAUCET_AMOUNT);
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
