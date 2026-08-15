import React, { useState } from 'react';
import { CloudSun, Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

const PRESET_CITIES = ['London', 'Tokyo', 'Paris', 'New York', 'Sydney', 'Mumbai'];

export default function WeatherForm({ contract, account, onRequestSuccess }) {
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'info' | 'success' | 'error', message: string, txHash?: string }

  const handleRequest = async (targetCity) => {
    const selectedCity = targetCity || city;
    if (!selectedCity.trim()) {
      setStatus({ type: 'error', message: 'Please enter a valid city name' });
      return;
    }

    if (!contract) {
      setStatus({ type: 'error', message: 'Smart contract not connected. Connect wallet first.' });
      return;
    }

    try {
      setLoading(true);
      setStatus({ type: 'info', message: `Sending request to Chainlink Oracle for ${selectedCity}...` });

      // Call requestWeather on WeatherOracle contract
      const tx = await contract.requestWeather(selectedCity);
      setStatus({ 
        type: 'info', 
        message: `Transaction submitted! Waiting for block confirmation...`,
        txHash: tx.hash
      });

      const receipt = await tx.wait();
      
      setStatus({ 
        type: 'success', 
        message: `Weather request for ${selectedCity} confirmed! Chainlink Oracle is fetching data off-chain.`,
        txHash: receipt.hash
      });

      setCity('');
      if (onRequestSuccess) {
        onRequestSuccess(selectedCity, receipt.hash);
      }
    } catch (err) {
      console.error("Error requesting weather:", err);
      const errorMessage = err?.reason || err?.message || 'Transaction failed or rejected';
      setStatus({ type: 'error', message: `Request failed: ${errorMessage}` });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card">
      <div className="card-header">
        <h2 className="card-title">
          <CloudSun className="text-cyan-400" size={24} />
          Request Weather Data
        </h2>
        <span className="pulsing-dot" title="Oracle Active"></span>
      </div>

      <div className="form-group">
        <label className="form-label">City Name</label>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <input
            type="text"
            className="input-field"
            placeholder="e.g. San Francisco, Berlin, Tokyo"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            disabled={loading || !account}
          />
          <button
            className="btn-primary"
            onClick={() => handleRequest()}
            disabled={loading || !account || !city.trim()}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                Requesting...
              </>
            ) : (
              <>
                <Send size={18} />
                Send Request
              </>
            )}
          </button>
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Quick Select City</label>
        <div className="preset-cities">
          {PRESET_CITIES.map((c) => (
            <button
              key={c}
              className="chip-btn"
              onClick={() => {
                setCity(c);
                handleRequest(c);
              }}
              disabled={loading || !account}
            >
              + {c}
            </button>
          ))}
        </div>
      </div>

      {status && (
        <div className={`status-box status-${status.type}`}>
          {status.type === 'info' && <Loader2 className="animate-spin" size={20} />}
          {status.type === 'success' && <CheckCircle2 size={20} />}
          {status.type === 'error' && <AlertCircle size={20} />}
          <div>
            <div>{status.message}</div>
            {status.txHash && (
              <div style={{ fontSize: '0.75rem', opacity: 0.8, marginTop: '4px' }}>
                Tx: {status.txHash.slice(0, 10)}...{status.txHash.slice(-8)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
