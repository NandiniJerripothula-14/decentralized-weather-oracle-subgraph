// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@chainlink/contracts/src/v0.8/shared/interfaces/LinkTokenInterface.sol";

contract MockLinkToken is ERC20, LinkTokenInterface {
    constructor() ERC20("ChainLink Token", "LINK") {
        _mint(msg.sender, 1000000 * 10**18);
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function allowance(address owner, address spender) public view override(ERC20, LinkTokenInterface) returns (uint256) {
        return super.allowance(owner, spender);
    }

    function approve(address spender, uint256 value) public override(ERC20, LinkTokenInterface) returns (bool) {
        return super.approve(spender, value);
    }

    function balanceOf(address account) public view override(ERC20, LinkTokenInterface) returns (uint256) {
        return super.balanceOf(account);
    }

    function decimals() public view override(ERC20, LinkTokenInterface) returns (uint8) {
        return super.decimals();
    }

    function name() public view override(ERC20, LinkTokenInterface) returns (string memory) {
        return super.name();
    }

    function symbol() public view override(ERC20, LinkTokenInterface) returns (string memory) {
        return super.symbol();
    }

    function totalSupply() public view override(ERC20, LinkTokenInterface) returns (uint256) {
        return super.totalSupply();
    }

    function transfer(address to, uint256 value) public override(ERC20, LinkTokenInterface) returns (bool) {
        return super.transfer(to, value);
    }

    function transferFrom(address from, address to, uint256 value) public override(ERC20, LinkTokenInterface) returns (bool) {
        return super.transferFrom(from, to, value);
    }

    function transferAndCall(address to, uint256 value, bytes calldata data) external override returns (bool success) {
        super.transfer(to, value);
        return true;
    }

    function decreaseApproval(address spender, uint256 addedValue) external override returns (bool success) {
        return true;
    }

    function increaseApproval(address spender, uint256 subtractedValue) external override {}
}
