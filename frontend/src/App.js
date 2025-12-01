import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate, useLocation } from 'react-router-dom';
import './App.css';

// Import page components
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MainLayout from './components/MainLayout';
import InputPage from './pages/InputPage';
import DashboardPage from './pages/DashboardPage';
import AnalysisPage from './pages/AnalysisPage';
import ProfilePage from './pages/ProfilePage';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

// Auth Context
export const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

// Analysis Data Context
export const AnalysisContext = createContext(null);

export const useAnalysis = () => {
  const context = useContext(AnalysisContext);
  if (!context) {
    throw new Error('useAnalysis must be used within AnalysisProvider');
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifyToken = async () => {
      if (token) {
        try {
          const response = await fetch(`${BACKEND_URL}/auth/users/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            const userData = await response.json();
            setUser(userData);
          } else {
            localStorage.removeItem('token');
            setToken(null);
          }
        } catch (error) {
          console.error('Token verification failed:', error);
        }
      }
      setLoading(false);
    };
    verifyToken();
  }, [token]);

  const login = async (username, password) => {
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

    const response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Login failed');
    }

    const data = await response.json();
    localStorage.setItem('token', data.access_token);
    setToken(data.access_token);
    
    const userResponse = await fetch(`${BACKEND_URL}/auth/users/me`, {
      headers: { 'Authorization': `Bearer ${data.access_token}` }
    });
    if (userResponse.ok) {
      const userData = await userResponse.json();
      setUser(userData);
    }
    
    return data;
  };

  const register = async (username, email, password) => {
    const response = await fetch(`${BACKEND_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || 'Registration failed');
    }

    return await response.json();
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('analysisData');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading, BACKEND_URL }}>
      {children}
    </AuthContext.Provider>
  );
};

const AnalysisProvider = ({ children }) => {
  const [sleepData, setSleepData] = useState(null);
  const [emotionData, setEmotionData] = useState(null);
  const [circadianData, setCircadianData] = useState(null);
  const [fusionData, setFusionData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  // Load saved data from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('analysisData');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSleepData(parsed.sleepData || null);
        setEmotionData(parsed.emotionData || null);
        setCircadianData(parsed.circadianData || null);
        setFusionData(parsed.fusionData || null);
        setHistory(parsed.history || []);
      } catch (e) {
        console.error('Failed to parse saved analysis data');
      }
    }
  }, []);

  // Save data to localStorage when it changes
  useEffect(() => {
    if (sleepData || emotionData || circadianData || fusionData) {
      const dataToSave = { sleepData, emotionData, circadianData, fusionData, history };
      localStorage.setItem('analysisData', JSON.stringify(dataToSave));
    }
  }, [sleepData, emotionData, circadianData, fusionData, history]);

  const addToHistory = (type, data) => {
    const newEntry = {
      id: Date.now(),
      type,
      data,
      timestamp: new Date().toISOString()
    };
    setHistory(prev => [newEntry, ...prev].slice(0, 50)); // Keep last 50 entries
  };

  const clearAllData = () => {
    setSleepData(null);
    setEmotionData(null);
    setCircadianData(null);
    setFusionData(null);
    setHistory([]);
    localStorage.removeItem('analysisData');
  };

  return (
    <AnalysisContext.Provider value={{
      sleepData, setSleepData,
      emotionData, setEmotionData,
      circadianData, setCircadianData,
      fusionData, setFusionData,
      history, setHistory,
      addToHistory,
      clearAllData,
      loading, setLoading
    }}>
      {children}
    </AnalysisContext.Provider>
  );
};

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
};

// Main App Component
function App() {
  return (
    <Router>
      <AuthProvider>
        <AnalysisProvider>
          <div className="app" data-testid="app-root">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route 
                path="/app/*" 
                element={
                  <ProtectedRoute>
                    <MainLayout>
                      <Routes>
                        <Route path="/" element={<Navigate to="/app/input" replace />} />
                        <Route path="/input" element={<InputPage />} />
                        <Route path="/dashboard" element={<DashboardPage />} />
                        <Route path="/analysis" element={<AnalysisPage />} />
                        <Route path="/profile" element={<ProfilePage />} />
                      </Routes>
                    </MainLayout>
                  </ProtectedRoute>
                } 
              />
            </Routes>
          </div>
        </AnalysisProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
