# System Architecture & Technical Specifications

## Overview
The **Decentralized Weather Data Oracle & Historical Subgraph** provides an end-to-end Web3 pipeline for requesting real-time weather data off-chain and indexing on-chain event logs for historical querying.

```
┌─────────────────┐       1. requestWeather()      ┌─────────────────────────┐
│ React Frontend  │ ─────────────────────────────> │ WeatherOracle Contract  │
│ (Ethers.js / UI)│                                │ (Solidity 0.8.19)       │
└─────────────────┘                                └─────────────────────────┘
        ▲                                                       │
        │                                                       │ 2. Chainlink Request
        │ 5. GraphQL Query                                      ▼
┌─────────────────┐       4. Emit Event            ┌─────────────────────────┐
│ The Graph       │ <───────────────────────────── │ Chainlink Oracle Node   │
│ Subgraph        │                                │ (External API Fetch)    │
└─────────────────┘                                └─────────────────────────┘
```

## Data Flow Pipeline

1. **Request Initiation (`requestWeather`)**:
   - User inputs city name on the React dashboard or CLI script.
   - Smart contract checks LINK token balance (minimum 0.1 LINK).
   - Generates a unique `bytes32 requestId` via ChainlinkAnyAPI `sendChainlinkRequest`.
   - Emits `event WeatherRequested(bytes32 indexed requestId, string city, address indexed requester)`.

2. **Oracle Fulfillment (`fulfill`)**:
   - Off-chain Chainlink Oracle receives request, queries OpenWeatherMap API off-chain, and encodes response.
   - Oracle executes callback `fulfill(bytes32 _requestId, string _weatherData)` or `fulfillWithDetails(...)` on `WeatherOracle.sol`.
   - Contract parses data, stores report in mapping `weatherReports[_requestId]`.
   - Emits `event WeatherReported(bytes32 indexed requestId, string city, int256 temperature, string description, uint256 timestamp)`.

3. **Indexing (`The Graph Protocol`)**:
   - The Graph Node monitors contract logs for `WeatherReported`.
   - AssemblyScript mapping in `subgraph/src/mappings/weather-oracle.ts` parses event data.
   - Idempotently creates or updates `WeatherReport` GraphQL entity in PostgreSQL store.

4. **Frontend Consumption (`Apollo Client`)**:
   - React application connects to GraphQL endpoint using `@apollo/client`.
   - Renders live list of historical reports with instant refresh, loading states, and fallback support.

## Smart Contract Security & Gas Optimization
- **Access Control**: Administrative functions (`setChainlinkOracle`, `setJobId`, `setFee`, `withdrawLink`) protected by OpenZeppelin `Ownable`.
- **Event-Driven Architecture**: Avoids keeping unnecessarily massive historical state arrays on-chain; delegates long-term historical storage to subgraph logs.
- **Idempotency**: Requests and reports are bound strictly by unique Chainlink `bytes32 requestId`.
