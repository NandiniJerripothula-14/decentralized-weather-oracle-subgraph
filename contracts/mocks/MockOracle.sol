// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface IChainlinkFulfill {
    function fulfill(bytes32 _requestId, string memory _weatherData) external;
    function fulfillWithDetails(bytes32 _requestId, int256 _temperature, string memory _description) external;
}

contract MockOracle {
    address public linkToken;
    uint256 private nonce = 1;

    event OracleRequest(
        bytes32 indexed specId,
        address requester,
        bytes32 requestId,
        uint256 payment,
        address callbackAddr,
        bytes4 callbackFunctionId,
        uint256 cancelExpiration,
        uint256 dataVersion,
        bytes data
    );

    constructor(address _link) {
        linkToken = _link;
    }

    function oracleRequest(
        address sender,
        uint256 payment,
        bytes32 specId,
        address callbackAddress,
        bytes4 callbackFunctionId,
        uint256 nonceValue,
        uint256 dataVersion,
        bytes calldata data
    ) external {
        bytes32 requestId = keccak256(abi.encodePacked(sender, nonceValue));
        emit OracleRequest(
            specId,
            sender,
            requestId,
            payment,
            callbackAddress,
            callbackFunctionId,
            block.timestamp + 5 minutes,
            dataVersion,
            data
        );
    }

    function fulfillOracleRequest(
        bytes32 requestId,
        address callbackAddress,
        string memory weatherData
    ) external returns (bool) {
        IChainlinkFulfill(callbackAddress).fulfill(requestId, weatherData);
        return true;
    }

    function fulfillOracleRequestWithDetails(
        bytes32 requestId,
        address callbackAddress,
        int256 temperature,
        string memory description
    ) external returns (bool) {
        IChainlinkFulfill(callbackAddress).fulfillWithDetails(requestId, temperature, description);
        return true;
    }
}
