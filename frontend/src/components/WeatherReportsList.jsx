import React, { useEffect, useState } from 'react';
import { gql, useQuery } from '@apollo/client';
import { History, RefreshCw, Thermometer, Calendar, User, Database } from 'lucide-react';

export const GET_WEATHER_REPORTS = gql`
  query GetWeatherReports {
    weatherReports(orderBy: timestamp, orderDirection: desc, first: 20) {
      id
      city
      temperature
      description
      timestamp
      requester
    }
  }
`;

export default function WeatherReportsList({ client, contract }) {
  const [reports, setReports] = useState([]);
  const [loadingLocal, setLoadingLocal] = useState(false);
  const [dataSource, setDataSource] = useState('subgraph'); // 'subgraph' | 'contract'

  // Apollo Client Query for Subgraph
  const { data, loading, error, refetch } = useQuery(GET_WEATHER_REPORTS, {
    client,
    pollInterval: 5000, // Poll every 5s for live indexed updates
    errorPolicy: 'ignore',
    skip: !client
  });

  // Fallback to fetch on-chain events directly if Subgraph is unavailable locally
  const fetchContractEvents = async () => {
    if (!contract) return;
    try {
      setLoadingLocal(true);
      const filter = contract.filters.WeatherReported();
      const events = await contract.queryFilter(filter, -5000);
      
      const parsedReports = events.map((event) => {
        const { requestId, city, temperature, description, timestamp } = event.args;
        return {
          id: requestId,
          city,
          temperature: Number(temperature),
          description,
          timestamp: Number(timestamp),
          requester: '0x' + requestId.slice(2, 42)
        };
      }).reverse();

      setReports(parsedReports);
      setDataSource('contract');
    } catch (err) {
      console.warn("Could not query contract events directly:", err);
    } finally {
      setLoadingLocal(false);
    }
  };

  useEffect(() => {
    if (data && data.weatherReports && data.weatherReports.length > 0) {
      setReports(data.weatherReports);
      setDataSource('subgraph');
    } else if (contract) {
      fetchContractEvents();
    }
  }, [data, contract]);

  const handleRefresh = () => {
    if (client) {
      refetch().catch(() => fetchContractEvents());
    } else if (contract) {
      fetchContractEvents();
    }
  };

  const formatTimestamp = (ts) => {
    if (!ts) return 'Just now';
    const date = new Date(Number(ts) * 1000);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="glass-card">
      <div className="card-header">
        <h2 className="card-title">
          <History className="text-blue-400" size={24} />
          Historical Weather Reports
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span className="wallet-badge" style={{ fontSize: '0.75rem', padding: '0.3rem 0.8rem' }}>
            <Database size={14} className="text-emerald-400" />
            Source: {dataSource === 'subgraph' ? 'The Graph Subgraph' : 'On-Chain Events'}
          </span>
          <button 
            className="chip-btn" 
            onClick={handleRefresh}
            title="Refresh Data"
            style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}
          >
            <RefreshCw size={14} className={loading || loadingLocal ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {(loading || loadingLocal) && reports.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 1rem auto' }} />
          <p>Querying indexed weather reports...</p>
        </div>
      ) : reports.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
          <p>No weather reports indexed yet.</p>
          <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
            Use the form on the left to submit a Chainlink weather data request!
          </p>
        </div>
      ) : (
        <div className="reports-grid">
          {reports.map((report, idx) => (
            <div key={report.id || idx} className="report-card">
              <div className="report-city">{report.city}</div>
              <div className="report-temp">
                {report.temperature}°C
              </div>
              <div className="report-desc">
                <Thermometer size={16} className="text-amber-400" />
                {report.description}
              </div>
              <div className="report-meta">
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Calendar size={12} />
                  {formatTimestamp(report.timestamp)}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <User size={12} />
                  {String(report.requester).slice(0, 6)}...{String(report.requester).slice(-4)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
