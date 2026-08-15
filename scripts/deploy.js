const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log(`Deploying WeatherOracle project contracts to network: ${network.name}...`);

  const [deployer] = await ethers.getSigners();
  console.log(`Deployer address: ${deployer.address}`);

  let linkTokenAddress = process.env.LINK_TOKEN_ADDRESS;
  let oracleAddress = process.env.CHAINLINK_ORACLE_ADDRESS;
  let jobId = process.env.CHAINLINK_JOB_ID
    ? ethers.zeroPadValue("0x" + process.env.CHAINLINK_JOB_ID.replace("0x", ""), 32)
    : ethers.zeroPadValue("0x29ea0cd9d59549578e085889fe55f56b", 32);

  // If on local network or mock address not provided, deploy mock contracts
  if (!linkTokenAddress || network.name === "hardhat" || network.name === "localhost") {
    console.log("Deploying Mock LINK Token...");
    const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
    const mockLinkToken = await MockLinkToken.deploy();
    await mockLinkToken.waitForDeployment();
    linkTokenAddress = await mockLinkToken.getAddress();
    console.log(`Mock LINK Token deployed at: ${linkTokenAddress}`);

    console.log("Deploying Mock Oracle...");
    const MockOracle = await ethers.getContractFactory("MockOracle");
    const mockOracle = await MockOracle.deploy(linkTokenAddress);
    await mockOracle.waitForDeployment();
    oracleAddress = await mockOracle.getAddress();
    console.log(`Mock Oracle deployed at: ${oracleAddress}`);
  }

  console.log("Deploying WeatherOracle contract...");
  const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
  const weatherOracle = await WeatherOracle.deploy(linkTokenAddress, oracleAddress, jobId);
  await weatherOracle.waitForDeployment();
  const weatherOracleAddress = await weatherOracle.getAddress();

  console.log(`\n==================================================`);
  console.log(`WeatherOracle Contract Deployed Successfully!`);
  console.log(`Address: ${weatherOracleAddress}`);
  console.log(`LINK Token Address: ${linkTokenAddress}`);
  console.log(`Oracle Address: ${oracleAddress}`);
  console.log(`==================================================\n`);

  // Save deployment artifact info for Frontend & Subgraph
  const deploymentInfo = {
    network: network.name,
    weatherOracle: weatherOracleAddress,
    linkToken: linkTokenAddress,
    oracle: oracleAddress,
    jobId: jobId,
    timestamp: new Date().toISOString()
  };

  const artifactPath = path.join(__dirname, "../deployment-output.json");
  fs.writeFileSync(artifactPath, JSON.stringify(deploymentInfo, null, 2));
  console.log(`Deployment details saved to ${artifactPath}`);

  // Copy ABI to frontend for easy import
  const frontendContractsDir = path.join(__dirname, "../frontend/src/contracts");
  if (!fs.existsSync(frontendContractsDir)) {
    fs.mkdirSync(frontendContractsDir, { recursive: true });
  }

  const contractArtifact = require("../artifacts/contracts/WeatherOracle.sol/WeatherOracle.json");
  fs.writeFileSync(
    path.join(frontendContractsDir, "WeatherOracle.json"),
    JSON.stringify(contractArtifact.abi, null, 2)
  );
  fs.writeFileSync(
    path.join(frontendContractsDir, "addresses.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log(`Frontend contracts ABI and deployment addresses generated!`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
