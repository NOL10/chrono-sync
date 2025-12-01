import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';

const LANDING_BG_IMAGE = 'https://customer-assets.emergentagent.com/job_a826cb50-a7a9-4f00-9985-6868cd75986c/artifacts/ul48ghko_chronosynclanding_page.webp';

const LandingPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div 
      data-testid="landing-page"
      className="landing-page"
      style={{ backgroundImage: `url(${LANDING_BG_IMAGE})` }}
    >
      <div className="landing-overlay"></div>
      
      <nav className="landing-nav" data-testid="landing-nav">
        <div className="nav-logo">
          <span className="logo-text">ChronoSync</span>
        </div>
        <div className="nav-actions">
          {user ? (
            <button 
              data-testid="dashboard-btn"
              className="nav-login-btn"
              onClick={() => navigate('/app/input')}
            >
              Dashboard
            </button>
          ) : (
            <button 
              data-testid="login-btn"
              className="nav-login-btn"
              onClick={() => navigate('/login')}
            >
              Login
            </button>
          )}
        </div>
      </nav>

      <div className="landing-content">
        <h1 className="landing-title" data-testid="landing-title">
          ChronoSync
        </h1>
        <p className="landing-subtitle" data-testid="landing-subtitle">
          Unlock the secrets of your biological rhythm
        </p>
        <p className="landing-description">
          Advanced AI-powered analysis of sleep patterns, emotional states, and circadian rhythms.
          Discover insights that transform your understanding of health and wellness.
        </p>
      </div>

      <div className="landing-cta">
        <button 
          data-testid="get-started-btn"
          className="get-started-btn"
          onClick={() => navigate(user ? '/app/input' : '/register')}
        >
          {user ? 'Go to Dashboard' : 'Get Started'}
        </button>
      </div>
    </div>
  );
};

export default LandingPage;
