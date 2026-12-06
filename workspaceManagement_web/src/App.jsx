import { useEffect, useState } from 'react';
import request from './services/http';
import { API_BASE_URL } from './config/api';

// Temporary start page: confirms the web client can reach the WMS backend.
// Replaced by the router + login screen in a later step.
const App = () => {
  const [status, setStatus] = useState({ state: 'wait', text: 'Checking server…' });

  useEffect(() => {
    request('/health')
      .then((data) =>
        setStatus(
          data?.database === 'connected'
            ? { state: 'ok', text: 'Backend & database connected' }
            : { state: 'err', text: 'Backend up, database unavailable' }
        )
      )
      .catch((err) => setStatus({ state: 'err', text: err.message }));
  }, []);

  return (
    <main className="boot">
      <div className="boot-card">
        <div className="boot-logo" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
        <h1>Workforce Management System</h1>
        <p className="sub">Multi-Company Workforce Administration Platform — Web</p>
        <span className={`boot-status ${status.state}`}>{status.text}</span>
        <p className="sub" style={{ marginTop: 14 }}>API: {API_BASE_URL}</p>
      </div>
    </main>
  );
};

export default App;
