# Decentralized Weather Data Oracle & Historical Subgraph

A production-grade Web3 application featuring a modular **Solidity Weather Oracle smart contract** powered by **Chainlink Any API**, an indexed **The Graph Protocol Subgraph** for historical weather query logs, and a modern **React Frontend Dashboard**.

---

## 🌟 Key Features

1. **Chainlink Any API Oracle Integration**:
   - Initiates external data requests for weather metrics (temperature, description).
   - Event-driven architecture emitting `WeatherRequested` and `WeatherReported` events.
   - Access control management for oracle addresses, job IDs, and LINK token payment balances.

2. **The Graph Subgraph Indexing**:
   - GraphQL schema defining immutable `WeatherReport` entities.
   - AssemblyScript mapping logic handling on-chain events idempotently.
   - High-performance, low-latency historical queries for dApps.

3. **React & Apollo Client Dashboard**:
   - Modern glassmorphism UI built with React, Ethers.js v6, and Apollo Client.
   - Wallet connection with MetaMask (network status, ETH balance, connected account).
   - Real-time weather request trigger and live list of historical weather reports.

4. **Containerization & Developer Tooling**:
   - Docker Compose setup for local EVM node (Hardhat/Anvil) and Graph Node.
   - Hardhat test suite with mock LINK tokens and mock oracle contracts (100% passing tests).

---

## 📂 Repository Structure

```
my-weather-dapp/
├── contracts/                       # Solidity smart contracts
│   ├── WeatherOracle.sol            # Core Chainlink Any API Oracle contract
│   └── mocks/
│       ├── MockLinkToken.sol        # Mock LINK token for local testing
│       └── MockOracle.sol           # Mock Chainlink Oracle for local testing
├── scripts/                         # Deployment and interaction scripts
│   ├── deploy.js                    # Hardhat deployment script
│   └── request-weather.js           # CLI script to request weather data
├── test/                            # Smart contract unit tests
│   └── WeatherOracle.test.js        # Hardhat test suite
├── subgraph/                        # The Graph subgraph project
│   ├── schema.graphql               # GraphQL entities definition
│   ├── subgraph.yaml                # Subgraph manifest
│   ├── abis/
│   │   └── WeatherOracle.json
│   └── src/mappings/
│       └── weather-oracle.ts        # AssemblyScript event mapping logic
├── frontend/                        # React frontend application
│   ├── src/
│   │   ├── components/
│   │   │   ├── WeatherForm.jsx      # Request weather UI component
│   │   │   └── WeatherReportsList.jsx # Subgraph GraphQL reports viewer
│   │   ├── App.jsx                  # Main React dashboard component
│   │   └── index.css                # Glassmorphism design system
│   ├── index.html
│   └── vite.config.js
├── .env.example                     # Environment variables template
├── ARCHITECTURE.md                  # Detailed architectural specifications
├── docker-compose.yml               # Containerized local dev environment
├── package.json
└── README.md
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js `v18+` or `v22+`
- npm `v9+` or `v11+`
- Docker & Docker Compose (optional for local Graph Node setup)

### 1. Installation

Clone the repository and install root dependencies:

```bash
git clone https://github.com/your-username/decentralized-weather-oracle-subgraph.git
cd decentralized-weather-oracle-subgraph
npm install
npm --prefix frontend install
```

### 2. Environment Configuration

Copy the example environment file and update with your API keys:

```bash
cp .env.example .env
```

---

## 🧪 Smart Contract Testing & Deployment

### Run Unit Tests
The unit test suite verifies contract deployment, LINK token payment checks, event emissions, fulfillment callbacks, and admin access control:

```bash
npx hardhat test
```

*Output:*
```text
  WeatherOracle Smart Contract
    Deployment & Configuration
      ✓ Should set the correct initial state parameters
    requestWeather
      ✓ Should revert if city string is empty
      ✓ Should revert if contract has insufficient LINK tokens
      ✓ Should successfully initiate request and emit WeatherRequested event
    fulfill Callback & Data Storage
      ✓ Should process fulfill callback and emit WeatherReported event
      ✓ Should process fulfillWithDetails callback correctly
    Access Control & Admin Functions
      ✓ Should allow owner to set new oracle address
      ✓ Should revert when non-owner attempts to update oracle address
      ✓ Should allow owner to update jobId and fee
      ✓ Should allow owner to withdraw LINK tokens

  10 passing (3s)
```

### Compile Smart Contracts
```bash
npx hardhat compile
```

### Deploy Smart Contracts Locally
Deploy `WeatherOracle` along with mock contracts to Hardhat network:

```bash
npx hardhat run scripts/deploy.js
```

### Execute Weather Request CLI
Request weather data for a city (e.g. Tokyo) and simulate oracle fulfillment:

```bash
npx hardhat run scripts/request-weather.js
```

---

## 📊 The Graph Subgraph

### Subgraph Manifest (`subgraph/subgraph.yaml`)
Targeting `WeatherReported` and `WeatherRequested` events from `WeatherOracle`:

```graphql
type WeatherReport @entity(immutable: true) {
  id: Bytes! # requestId
  city: String!
  temperature: Int!
  description: String!
  timestamp: BigInt!
  requester: Bytes! # Address of the user who made the request
}
```

### Deploying Subgraph
To build and deploy the subgraph to local or hosted Graph Node:

```bash
cd subgraph
npm run codegen
npm run build
npm run deploy-local
```

---

## 💻 React Frontend Application

### Run Local Development Server

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build Production Frontend Bundle

```bash
npm --prefix frontend run build
```

---

## 🐳 Docker Compose Workflow

To spin up a complete local EVM network, Graph Node, IPFS, and PostgreSQL stack:

```bash
docker-compose up -d
```

Services exposed:
- **Hardhat EVM RPC**: `http://localhost:8545`
- **Graph Node GraphQL**: `http://localhost:8000/subgraphs/name/weather-oracle-subgraph`
- **Graph Node Admin**: `http://localhost:8020`
- **IPFS**: `http://localhost:5001`

---

## 🛡️ Security & Gas Optimization

1. **Minimal On-Chain Storage**:
   Historical records are emitted as indexed Ethereum logs (`WeatherReported`), reducing storage costs.
2. **Access Control**:
   `Ownable` restricts oracle configuration updates (`updateChainlinkOracle`, `setJobId`, `setFee`, `withdrawLink`).
3. **Idempotency**:
   Unique `bytes32 requestId` handles request-response pairing without state overlap.

---

## 📜 License
MIT License
