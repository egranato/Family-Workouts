import { useState } from 'react';
import LoginPage from './components/LoginPage';
import Dashboard from './components/Dashboard';
import './App.css';

function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'));

  if (!token) {
    return <LoginPage onLogin={setToken} />;
  }

  return (
    <Dashboard
      onLogout={() => {
        localStorage.removeItem('token');
        setToken(null);
      }}
    />
  );
}

export default App;
