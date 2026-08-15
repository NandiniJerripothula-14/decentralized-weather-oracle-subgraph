const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [signer] = await ethers.getSigners();
  const city = process.argv[2] || "Tokyo";

  console.log(`Executing request-weather script on network: ${network.name}`);
  console.log(`Requesting weather report for city: ${city}...`);

  // Deploy fresh contracts if running in-memory or load from deployment artifact
  let deployment;
  const deploymentPath = path.join(__dirname, "../deployment-output.json");

  let code = "0x";
  if (fs.existsSync(deploymentPath)) {
    deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
    code = await ethers.provider.getCode(deployment.weatherOracle);
  }

  if (!deployment || code === "0x") {
    console.log("No deployed contract found at saved address on current node. Deploying temporary instances for script execution...");
    const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
    const mockLinkToken = await MockLinkToken.deploy();
    await mockLinkToken.waitForDeployment();
    const linkAddress = await mockLinkToken.getAddress();

    const MockOracle = await ethers.getContractFactory("MockOracle");
    const mockOracle = await MockOracle.deploy(linkAddress);
    await mockOracle.waitForDeployment();
    const oracleAddress = await mockOracle.getAddress();

    const jobId = ethers.zeroPadValue("0x29ea0cd9d59549578e085889fe55f56b", 32);

    const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
    const weatherOracle = await WeatherOracle.deploy(linkAddress, oracleAddress, jobId);
    await weatherOracle.waitForDeployment();
    const weatherOracleAddress = await weatherOracle.getAddress();

    deployment = {
      weatherOracle: weatherOracleAddress,
      linkToken: linkAddress,
      oracle: oracleAddress,
      jobId: jobId
    };
  }

  const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
  const weatherOracle = WeatherOracle.attach(deployment.weatherOracle);

  const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
  const linkToken = MockLinkToken.attach(deployment.linkToken);
  
  const balance = await linkToken.balanceOf(deployment.weatherOracle);
  console.log(`Current WeatherOracle LINK balance: ${ethers.formatEther(balance)} LINK`);

  if (balance < ethers.parseEther("0.1")) {
    console.log("Funding WeatherOracle contract with 5 LINK...");
    const txFund = await linkToken.transfer(deployment.weatherOracle, ethers.parseEther("5"));
    await txFund.wait();
    console.log("Funding complete.");
  }

  const tx = await weatherOracle.requestWeather(city);
  const receipt = await tx.wait();

  const reqEvent = receipt.logs.find(
    (log) => weatherOracle.interface.parseLog(log)?.name === "WeatherRequested"
  );
  const parsedReq = weatherOracle.interface.parseLog(reqEvent);
  const requestId = parsedReq.args.requestId;

  console.log(`\n==================================================`);
  console.log(`Weather request sent successfully!`);
  console.log(`Request ID: ${requestId}`);
  console.log(`Requester: ${parsedReq.args.requester}`);
  console.log(`==================================================\n`);

  if (deployment.oracle) {
    console.log("Simulating Oracle fulfillment callback via MockOracle...");
    const MockOracle = await ethers.getContractFactory("MockOracle");
    const mockOracle = MockOracle.attach(deployment.oracle);

    const fulfillTx = await mockOracle.fulfillOracleRequestWithDetails(
      requestId,
      deployment.weatherOracle,
      22,
      `Partly Cloudy 22°C in ${city}`
    );
    await fulfillTx.wait();
    console.log("Mock Oracle fulfillment completed!");

    const report = await weatherOracle.weatherReports(requestId);
    console.log("\n--- Weather Report Result ---");
    console.log(`City: ${report.city}`);
    console.log(`Temperature: ${report.temperature.toString()}°C`);
    console.log(`Description: ${report.description}`);
    console.log(`Timestamp: ${new Date(Number(report.timestamp) * 1000).toLocaleString()}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Weather request execution failed:", error);
    process.exit(1);
  });
