// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/shared/interfaces/LinkTokenInterface.sol";
import "@chainlink/contracts/src/v0.8/ChainlinkClient.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title WeatherOracle
 * @notice Decentralized Weather Data Oracle integrated with Chainlink Any API
 * @dev Fetches off-chain weather data and emits events for Graph Subgraph indexing
 */
contract WeatherOracle is ChainlinkClient, Ownable {
    using Chainlink for Chainlink.Request;

    // Events
    event WeatherRequested(bytes32 indexed requestId, string city, address indexed requester);
    event WeatherReported(
        bytes32 indexed requestId,
        string city,
        int256 temperature,
        string description,
        uint256 timestamp
    );
    event FeeUpdated(uint256 oldFee, uint256 newFee);
    event OracleUpdated(address oldOracle, address newOracle);
    event JobIdUpdated(bytes32 oldJobId, bytes32 newJobId);

    // Structs
    struct WeatherReport {
        string city;
        int256 temperature;
        string description;
        uint256 timestamp;
        address requester;
    }

    // State Variables
    mapping(bytes32 => WeatherReport) public weatherReports;
    mapping(bytes32 => string) public requestCities;
    mapping(bytes32 => address) public requestRequesters;

    address public chainlinkToken;
    address public oracle;
    bytes32 public jobId;
    uint256 public fee;

    /**
     * @notice Constructor initializes Chainlink parameters and ownership
     * @param _link LINK Token address
     * @param _oracle Chainlink Oracle node address
     * @param _jobId Chainlink Job ID
     */
    constructor(address _link, address _oracle, bytes32 _jobId) Ownable() {
        require(_link != address(0), "Invalid LINK token address");
        require(_oracle != address(0), "Invalid oracle address");

        setChainlinkToken(_link);
        setChainlinkOracle(_oracle);
        jobId = _jobId;
        chainlinkToken = _link;
        oracle = _oracle;
        fee = 0.1 * 10**18; // Default 0.1 LINK
    }

    /**
     * @notice Initiates a Chainlink request for weather data
     * @param _city Name of the target city
     * @return requestId Unique Chainlink request identifier
     */
    function requestWeather(string memory _city) public payable returns (bytes32 requestId) {
        require(bytes(_city).length > 0, "City name cannot be empty");
        
        // Ensure contract has sufficient LINK balance for oracle payment
        LinkTokenInterface link = LinkTokenInterface(chainlinkToken);
        require(link.balanceOf(address(this)) >= fee, "Insufficient LINK tokens in contract");

        Chainlink.Request memory request = buildChainlinkRequest(
            jobId,
            address(this),
            this.fulfill.selector
        );

        // Add parameters for external API call
        request.add("get", string(abi.encodePacked("https://api.openweathermap.org/data/2.5/weather?q=", _city, "&units=metric")));
        request.add("path", "main.temp");

        requestId = sendChainlinkRequest(request, fee);

        // Store request context
        requestCities[requestId] = _city;
        requestRequesters[requestId] = msg.sender;

        emit WeatherRequested(requestId, _city, msg.sender);
    }

    /**
     * @notice Chainlink fulfillment callback function receiving raw JSON weather string
     * @param _requestId Unique ID of the request being fulfilled
     * @param _weatherData Weather payload returned by Chainlink Oracle
     */
    function fulfill(bytes32 _requestId, string memory _weatherData) 
        public 
        recordChainlinkFulfillment(_requestId) 
    {
        string memory city = requestCities[_requestId];
        address requester = requestRequesters[_requestId];

        if (bytes(city).length == 0) {
            city = "Unknown";
        }

        // Parse temperature and description from weather string or simplified JSON format
        (int256 temperature, string memory description) = parseWeatherData(_weatherData);

        WeatherReport memory report = WeatherReport({
            city: city,
            temperature: temperature,
            description: description,
            timestamp: block.timestamp,
            requester: requester
        });

        weatherReports[_requestId] = report;

        emit WeatherReported(_requestId, city, temperature, description, block.timestamp);
    }

    /**
     * @notice Alternative fulfillment callback for direct numeric/parsed data payload
     * @param _requestId Unique ID of the request
     * @param _temperature Numeric temperature value
     * @param _description Weather text description
     */
    function fulfillWithDetails(
        bytes32 _requestId,
        int256 _temperature,
        string memory _description
    ) public recordChainlinkFulfillment(_requestId) {
        string memory city = requestCities[_requestId];
        address requester = requestRequesters[_requestId];

        if (bytes(city).length == 0) {
            city = "Unknown";
        }

        WeatherReport memory report = WeatherReport({
            city: city,
            temperature: _temperature,
            description: _description,
            timestamp: block.timestamp,
            requester: requester
        });

        weatherReports[_requestId] = report;

        emit WeatherReported(_requestId, city, _temperature, _description, block.timestamp);
    }

    /**
     * @notice Internal helper to parse temperature & description from incoming weather payload string
     * @param _data Input string containing numeric temp or JSON key-value format
     */
    function parseWeatherData(string memory _data) 
        internal 
        pure 
        returns (int256 temperature, string memory description) 
    {
        bytes memory dataBytes = bytes(_data);
        if (dataBytes.length == 0) {
            return (0, "No data");
        }

        // Simple check if data starts with JSON format {"temp":...} or raw format
        // For demonstration & testing, parse integer or default formatted string
        int256 parsedTemp = 0;
        bool isNegative = false;
        uint256 startIdx = 0;

        // Check for minus sign
        if (dataBytes[0] == "-") {
            isNegative = true;
            startIdx = 1;
        }

        bool hasDigit = false;
        for (uint256 i = startIdx; i < dataBytes.length; i++) {
            uint8 b = uint8(dataBytes[i]);
            if (b >= 48 && b <= 57) { // '0' to '9'
                hasDigit = true;
                parsedTemp = parsedTemp * 10 + int256(uint256(b - 48));
            } else if (b == 46 || b == 44) { // comma or dot, break for whole int
                break;
            } else if (hasDigit) {
                break;
            }
        }

        if (isNegative) {
            parsedTemp = -parsedTemp;
        }

        if (hasDigit) {
            temperature = parsedTemp;
            description = _data;
        } else {
            temperature = 20; // Fallback demo default
            description = _data;
        }
    }

    // Admin & Configuration Functions

    function updateChainlinkOracle(address _oracle) public onlyOwner {
        require(_oracle != address(0), "Invalid oracle address");
        emit OracleUpdated(oracle, _oracle);
        oracle = _oracle;
        setChainlinkOracle(_oracle);
    }

    function setJobId(bytes32 _jobId) public onlyOwner {
        emit JobIdUpdated(jobId, _jobId);
        jobId = _jobId;
    }

    function setFee(uint256 _fee) public onlyOwner {
        emit FeeUpdated(fee, _fee);
        fee = _fee;
    }

    /**
     * @notice Withdraw LINK tokens from contract balance to owner
     */
    function withdrawLink() public onlyOwner {
        LinkTokenInterface link = LinkTokenInterface(chainlinkToken);
        uint256 balance = link.balanceOf(address(this));
        require(balance > 0, "No LINK balance to withdraw");
        require(link.transfer(owner(), balance), "LINK transfer failed");
    }

    /**
     * @notice Withdraw ETH balance sent to contract
     */
    function withdrawFees() public onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No ETH balance to withdraw");
        payable(owner()).transfer(balance);
    }

    /**
     * @notice Receive fallback function to receive ETH
     */
    receive() external payable {}
}
