const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("WeatherOracle Smart Contract", function () {
  let weatherOracle, mockLinkToken, mockOracle;
  let owner, requester, addr1;
  const jobId = ethers.zeroPadValue("0x29ea0cd9d59549578e085889fe55f56b", 32);
  const fee = ethers.parseEther("0.1");

  beforeEach(async function () {
    [owner, requester, addr1] = await ethers.getSigners();

    // Deploy Mock LINK Token
    const MockLinkToken = await ethers.getContractFactory("MockLinkToken");
    mockLinkToken = await MockLinkToken.deploy();
    await mockLinkToken.waitForDeployment();

    // Deploy Mock Oracle
    const MockOracle = await ethers.getContractFactory("MockOracle");
    mockOracle = await MockOracle.deploy(await mockLinkToken.getAddress());
    await mockOracle.waitForDeployment();

    // Deploy WeatherOracle
    const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
    weatherOracle = await WeatherOracle.deploy(
      await mockLinkToken.getAddress(),
      await mockOracle.getAddress(),
      jobId
    );
    await weatherOracle.waitForDeployment();

    // Fund WeatherOracle contract with LINK tokens
    await mockLinkToken.transfer(await weatherOracle.getAddress(), ethers.parseEther("10"));
  });

  describe("Deployment & Configuration", function () {
    it("Should set the correct initial state parameters", async function () {
      expect(await weatherOracle.chainlinkToken()).to.equal(await mockLinkToken.getAddress());
      expect(await weatherOracle.oracle()).to.equal(await mockOracle.getAddress());
      expect(await weatherOracle.jobId()).to.equal(jobId);
      expect(await weatherOracle.fee()).to.equal(fee);
      expect(await weatherOracle.owner()).to.equal(owner.address);
    });
  });

  describe("requestWeather", function () {
    it("Should revert if city string is empty", async function () {
      await expect(
        weatherOracle.connect(requester).requestWeather("")
      ).to.be.revertedWith("City name cannot be empty");
    });

    it("Should revert if contract has insufficient LINK tokens", async function () {
      // Deploy unfunded WeatherOracle
      const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
      const unfundedOracle = await WeatherOracle.deploy(
        await mockLinkToken.getAddress(),
        await mockOracle.getAddress(),
        jobId
      );
      await unfundedOracle.waitForDeployment();

      await expect(
        unfundedOracle.connect(requester).requestWeather("Tokyo")
      ).to.be.revertedWith("Insufficient LINK tokens in contract");
    });

    it("Should successfully initiate request and emit WeatherRequested event", async function () {
      const tx = await weatherOracle.connect(requester).requestWeather("London");
      const receipt = await tx.wait();

      // Verify event emission
      const event = receipt.logs.find(
        (log) => weatherOracle.interface.parseLog(log)?.name === "WeatherRequested"
      );
      expect(event).to.not.be.undefined;
      const parsedLog = weatherOracle.interface.parseLog(event);

      expect(parsedLog.args.city).to.equal("London");
      expect(parsedLog.args.requester).to.equal(requester.address);
      expect(parsedLog.args.requestId).to.not.be.undefined;
    });
  });

  describe("fulfill Callback & Data Storage", function () {
    it("Should process fulfill callback and emit WeatherReported event", async function () {
      const tx = await weatherOracle.connect(requester).requestWeather("Paris");
      const receipt = await tx.wait();

      const reqEvent = receipt.logs.find(
        (log) => weatherOracle.interface.parseLog(log)?.name === "WeatherRequested"
      );
      const parsedReq = weatherOracle.interface.parseLog(reqEvent);
      const requestId = parsedReq.args.requestId;

      // Simulate Oracle fulfillment
      const fulfillTx = await mockOracle.fulfillOracleRequest(
        requestId,
        await weatherOracle.getAddress(),
        "25C Sunny"
      );
      const fulfillReceipt = await fulfillTx.wait();

      // Check WeatherReported event
      const repEvent = fulfillReceipt.logs.find(
        (log) => weatherOracle.interface.parseLog(log)?.name === "WeatherReported"
      );
      expect(repEvent).to.not.be.undefined;
      const parsedRep = weatherOracle.interface.parseLog(repEvent);

      expect(parsedRep.args.city).to.equal("Paris");
      expect(parsedRep.args.temperature).to.equal(25n);
      expect(parsedRep.args.description).to.equal("25C Sunny");

      // Verify on-chain report state
      const report = await weatherOracle.weatherReports(requestId);
      expect(report.city).to.equal("Paris");
      expect(report.temperature).to.equal(25n);
      expect(report.description).to.equal("25C Sunny");
      expect(report.requester).to.equal(requester.address);
    });

    it("Should process fulfillWithDetails callback correctly", async function () {
      const tx = await weatherOracle.connect(requester).requestWeather("Berlin");
      const receipt = await tx.wait();

      const reqEvent = receipt.logs.find(
        (log) => weatherOracle.interface.parseLog(log)?.name === "WeatherRequested"
      );
      const parsedReq = weatherOracle.interface.parseLog(reqEvent);
      const requestId = parsedReq.args.requestId;

      // Simulate detailed oracle callback
      await mockOracle.fulfillOracleRequestWithDetails(
        requestId,
        await weatherOracle.getAddress(),
        -5,
        "Heavy Snow"
      );

      const report = await weatherOracle.weatherReports(requestId);
      expect(report.city).to.equal("Berlin");
      expect(report.temperature).to.equal(-5n);
      expect(report.description).to.equal("Heavy Snow");
      expect(report.requester).to.equal(requester.address);
    });
  });

  describe("Access Control & Admin Functions", function () {
    it("Should allow owner to set new oracle address", async function () {
      await weatherOracle.updateChainlinkOracle(addr1.address);
      expect(await weatherOracle.oracle()).to.equal(addr1.address);
    });

    it("Should revert when non-owner attempts to update oracle address", async function () {
      await expect(
        weatherOracle.connect(requester).updateChainlinkOracle(addr1.address)
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });

    it("Should allow owner to update jobId and fee", async function () {
      const newJobId = ethers.zeroPadValue("0x39ea0cd9d59549578e085889fe55f56b", 32);
      const newFee = ethers.parseEther("0.2");

      await weatherOracle.setJobId(newJobId);
      await weatherOracle.setFee(newFee);

      expect(await weatherOracle.jobId()).to.equal(newJobId);
      expect(await weatherOracle.fee()).to.equal(newFee);
    });

    it("Should allow owner to withdraw LINK tokens", async function () {
      const initialOwnerBalance = await mockLinkToken.balanceOf(owner.address);
      await weatherOracle.withdrawLink();
      const finalOwnerBalance = await mockLinkToken.balanceOf(owner.address);

      expect(finalOwnerBalance).to.be.gt(initialOwnerBalance);
      expect(await mockLinkToken.balanceOf(await weatherOracle.getAddress())).to.equal(0n);
    });
  });
});
