import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { ApolloClient, InMemoryCache, ApolloProvider } from '@apollo/client';
import { CloudRain, Wallet, ExternalLink, ShieldCheck } from 'lucide-react';
import WeatherForm from './components/WeatherForm';
import WeatherReportsList from './components/WeatherReportsList';
import WeatherOracleABI from './contracts/WeatherOracle.json';
import deploymentAddresses from './contracts/addresses.json';

const SUBGRAPH_URI = process.env.VITE_SUBGRAPH_URI || 'http://localhost:8000/subgraphs/name/weather-oracle-subgraph';

const client = new ApolloClient({
  uri: SUBGRAPH_URI,
  cache: new InMemoryCache(),
});

function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [contract, setContract] = useState(null);
  const [account, setAccount] = useState(null);
  const [balance, setBalance] = useState('0.0');
  const [networkName, setNetworkName] = useState('Not Connected');

  const contractAddress = deploymentAddresses?.weatherOracle || '0x5FbDB2315678afecb367f032d93F642f64180aa3';

  useEffect(() => {
    const initWeb3 = async () => {
      if (window.ethereum) {
        try {
          const web3Provider = new ethers.BrowserProvider(window.ethereum);
          setProvider(web3Provider);

          const accounts = await web3Provider.send("eth_accounts", []);
          if (accounts.length > 0) {
            await handleAccountsChanged(accounts, web3Provider);
          }

          window.ethereum.on('accountsChanged', (newAccounts) => {
            handleAccountsChanged(newAccounts, web3Provider);
          });
        } catch (err) {
          console.error("Web3 initialization error:", err);
        }
      }
    };

    initWeb3();
  }, []);

  const handleAccountsChanged = async (accounts, web3Provider) => {
    if (accounts.length > 0) {
      const activeAccount = accounts[0];
      setAccount(activeAccount);

      const activeSigner = await web3Provider.getSigner();
      setSigner(activeSigner);

      const network = await web3Provider.getNetwork();
      setNetworkName(network.name === 'unknown' ? `Localhost (${network.chainId})` : network.name);

      const bal = await web3Provider.getBalance(activeAccount);
      setBalance(Number(ethers.formatEther(bal)).toFixed(4));

      if (WeatherOracleABI) {
        const weatherContract = new ethers.Contract(contractAddress, WeatherOracleABI, activeSigner);
        setContract(weatherContract);
      }
    } else {
      setAccount(null);
      setSigner(null);
      setContract(null);
    }
  };

  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const web3Provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await web3Provider.send("eth_requestAccounts", []);
        await handleAccountsChanged(accounts, web3Provider);
      } catch (err) {
        alert("Wallet connection failed: " + err.message);
      }
    } else {
      alert("MetaMask is required to interact with this Web3 Weather Oracle. Please install MetaMask!");
    }
  };

  return (
    <ApolloProvider client={client}>
      <div className="app-container">
        {/* Navigation Header */}
        <header className="header">
          <div className="brand">
            <div className="brand-icon">
              <CloudRain size={24} />
            </div>
            <div>
              <h1 className="brand-title">Decentralized Weather Oracle</h1>
              <div className="brand-subtitle">Chainlink Any API • The Graph Protocol</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {account ? (
              <div className="wallet-badge">
                <ShieldCheck size={16} className="text-emerald-400" />
                <div>
                  <div style={{ fontWeight: 600 }}>{account.slice(0, 6)}...{account.slice(-4)}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {balance} ETH • {networkName}
                  </div>
                </div>
              </div>
            ) : (
              <button className="btn-primary" onClick={connectWallet}>
                <Wallet size={18} />
                Connect Wallet
              </button>
            )}
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="dashboard-grid">
          <div>
            <WeatherForm 
              contract={contract} 
              account={account} 
              onRequestSuccess={() => console.log("Weather request completed")}
            />
            
            <div className="glass-card" style={{ marginTop: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
                System Architecture
              </h3>
              <ul style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: '1.7', paddingLeft: '1.2rem' }}>
                <li>Smart Contract: <code style={{ color: 'var(--accent-cyan)' }}>{contractAddress.slice(0, 10)}...</code></li>
                <li>Chainlink Job ID: <code style={{ color: 'var(--accent-purple)' }}>29ea0cd9...</code></li>
                <li>Indexing Engine: <span style={{ color: 'var(--accent-emerald)' }}>The Graph Subgraph v1.0</span></li>
              </ul>
            </div>
          </div>

          <div>
            <WeatherReportsList client={client} contract={contract} />
          </div>
        </main>
      </div>
    </ApolloProvider>
  );
}

export default App;
