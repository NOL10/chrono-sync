import React, { useMemo, useEffect, useState } from 'react';
import { useAuth, useAnalysis } from '../App';
import { useNavigate } from 'react-router-dom';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, BarChart, Bar, RadarChart, PolarGrid, PolarAngleAxis, Radar
} from 'recharts';
import { 
  User, Mail, Calendar, Activity, TrendingUp, Award, Clock, 
  Moon, Brain, Trash2, BarChart2, Target, CheckCircle, Star,
  Zap, Heart, Sun, Timer, Shield, Trophy, Medal, Crown,
  ArrowUp, ArrowDown, Minus, RefreshCw, Download, Settings
} from 'lucide-react';
import { format, parseISO, differenceInDays } from 'date-fns';

const ProfilePage = () => {
  const navigate = useNavigate();
  const { user, token, BACKEND_URL } = useAuth();
  const { history, setHistory, clearAllData, sleepData, emotionData, circadianData, 
          setSleepData, setEmotionData, setCircadianData, setFusionData } = useAnalysis();
  const [loading, setLoading] = useState(true);
  const [backendHistory, setBackendHistory] = useState([]);

  // Fetch history from backend
  useEffect(() => {
    const fetchData = async () => {
      if (!token) return;
      setLoading(true);
      try {
        // Fetch fusion data
        const fusionResponse = await fetch(`${BACKEND_URL}/fusion`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (fusionResponse.ok) {
          const data = await fusionResponse.json();
          setFusionData(data);
          if (data.fusion_summary) {
            if (data.fusion_summary.sleep) setSleepData(data.fusion_summary.sleep);
            if (data.fusion_summary.emotion) setEmotionData(data.fusion_summary.emotion);
            if (data.fusion_summary.circadian) setCircadianData(data.fusion_summary.circadian);
          }
        }

        // Fetch history
        const historyResponse = await fetch(`${BACKEND_URL}/history`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (historyResponse.ok) {
          const historyData = await historyResponse.json();
          if (historyData.history) {
            setBackendHistory(historyData.history);
          }
        }
      } catch (err) {
        console.error('Failed to fetch data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  // Combine frontend and backend history
  const allHistory = useMemo(() => {
    const combined = [...(history || []), ...(backendHistory || [])];
    // Sort by date descending and remove duplicates
    const seen = new Set();
    return combined
      .sort((a, b) => new Date(b.timestamp || b.created_at) - new Date(a.timestamp || a.created_at))
      .filter(item => {
        const key = `${item.type || item.file_type}-${item.timestamp || item.created_at}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 50);
  }, [history, backendHistory]);

  // Calculate progress metrics
  const progressMetrics = useMemo(() => {
    const sleepHistory = allHistory.filter(h => (h.type || h.file_type) === 'sleep');
    const emotionHistory = allHistory.filter(h => (h.type || h.file_type) === 'emotion');
    const circadianHistory = allHistory.filter(h => (h.type || h.file_type) === 'circadian');

    // Calculate trends
    const sleepScores = sleepHistory
      .filter(h => h.data?.main_sleep_metrics?.scores?.overall_score || h.summary?.main_sleep_metrics?.scores?.overall_score)
      .map(h => ({
        score: h.data?.main_sleep_metrics?.scores?.overall_score || h.summary?.main_sleep_metrics?.scores?.overall_score,
        date: h.timestamp || h.created_at
      }));

    let sleepTrend = 'stable';
    if (sleepScores.length >= 2) {
      const recent = sleepScores.slice(0, Math.ceil(sleepScores.length / 2));
      const older = sleepScores.slice(Math.ceil(sleepScores.length / 2));
      const recentAvg = recent.reduce((a, b) => a + b.score, 0) / recent.length;
      const olderAvg = older.reduce((a, b) => a + b.score, 0) / older.length;
      if (recentAvg > olderAvg + 5) sleepTrend = 'improving';
      else if (recentAvg < olderAvg - 5) sleepTrend = 'declining';
    }

    return {
      totalAnalyses: allHistory.length,
      sleepAnalyses: sleepHistory.length,
      emotionAnalyses: emotionHistory.length,
      circadianAnalyses: circadianHistory.length,
      lastAnalysis: allHistory.length > 0 ? allHistory[0].timestamp || allHistory[0].created_at : null,
      sleepTrend,
      sleepScores,
      memberSince: new Date(),
      daysActive: allHistory.length > 0 
        ? differenceInDays(new Date(), new Date(allHistory[allHistory.length - 1].timestamp || allHistory[allHistory.length - 1].created_at)) + 1
        : 0
    };
  }, [allHistory]);

  // Progress tracking data for chart
  const progressChartData = useMemo(() => {
    return progressMetrics.sleepScores
      .slice(0, 10)
      .reverse()
      .map((entry, index) => ({
        name: `#${index + 1}`,
        sleepScore: entry.score || 0,
        date: format(new Date(entry.date), 'MMM dd')
      }));
  }, [progressMetrics]);

  // Current metrics summary
  const currentMetrics = useMemo(() => {
    const metrics = [];
    
    if (sleepData?.main_sleep_metrics) {
      const m = sleepData.main_sleep_metrics;
      metrics.push(
        { label: 'Sleep Score', value: m.scores?.overall_score?.toFixed(0), unit: '/100', category: 'sleep', icon: Moon },
        { label: 'Sleep Efficiency', value: m['sleep_efficiency_%']?.toFixed(1), unit: '%', category: 'sleep', icon: Zap },
        { label: 'Deep Sleep', value: m.stage_percentages?.N3?.toFixed(1), unit: '%', category: 'sleep', icon: Moon },
        { label: 'REM Sleep', value: m.stage_percentages?.REM?.toFixed(1), unit: '%', category: 'sleep', icon: Brain },
        { label: 'Sleep Duration', value: (m.total_sleep_minutes / 60)?.toFixed(1), unit: 'hrs', category: 'sleep', icon: Timer },
        { label: 'Sleep Cycles', value: m.estimated_cycles, unit: '', category: 'sleep', icon: Activity }
      );
    }
    
    if (emotionData?.summary) {
      metrics.push(
        { label: 'Emotional State', value: emotionData.summary.dominant_emotion, unit: '', category: 'emotion', icon: Heart },
        { label: 'Stress Level', value: (emotionData.summary.stress_ratio * 100)?.toFixed(0), unit: '%', category: 'emotion', icon: Activity }
      );
    }
    
    if (circadianData) {
      metrics.push(
        { label: 'Chronotype', value: circadianData.chronotype, unit: '', category: 'circadian', icon: Sun },
        { label: 'Rhythm Strength', value: circadianData.amplitude?.toFixed(1), unit: '', category: 'circadian', icon: Activity }
      );
    }
    
    return metrics;
  }, [sleepData, emotionData, circadianData]);

  // Calculate achievements
  const achievements = useMemo(() => {
    const result = [];
    const totalAnalyses = progressMetrics.totalAnalyses;
    
    // Analysis milestones
    result.push({
      id: 'first-analysis',
      title: 'First Steps',
      description: 'Complete your first analysis',
      icon: Star,
      earned: totalAnalyses >= 1,
      progress: Math.min(100, totalAnalyses * 100)
    });
    
    result.push({
      id: 'dedicated-5',
      title: 'Getting Started',
      description: 'Complete 5 analyses',
      icon: Medal,
      earned: totalAnalyses >= 5,
      progress: Math.min(100, (totalAnalyses / 5) * 100)
    });
    
    result.push({
      id: 'committed-10',
      title: 'Committed Tracker',
      description: 'Complete 10 analyses',
      icon: Trophy,
      earned: totalAnalyses >= 10,
      progress: Math.min(100, (totalAnalyses / 10) * 100)
    });
    
    result.push({
      id: 'health-champion',
      title: 'Health Champion',
      description: 'Complete 25 analyses',
      icon: Crown,
      earned: totalAnalyses >= 25,
      progress: Math.min(100, (totalAnalyses / 25) * 100)
    });

    // Complete profile achievement
    result.push({
      id: 'complete-profile',
      title: 'Complete Profile',
      description: 'Analyze all three metrics (sleep, emotion, circadian)',
      icon: Shield,
      earned: sleepData && emotionData && circadianData,
      progress: ((sleepData ? 33 : 0) + (emotionData ? 33 : 0) + (circadianData ? 34 : 0))
    });

    // Sleep quality achievements
    if (sleepData?.main_sleep_metrics?.scores?.overall_score >= 80) {
      result.push({
        id: 'sleep-master',
        title: 'Sleep Master',
        description: 'Achieve 80+ sleep quality score',
        icon: Moon,
        earned: true,
        progress: 100
      });
    }

    if (sleepData?.main_sleep_metrics?.['sleep_efficiency_%'] >= 90) {
      result.push({
        id: 'efficiency-expert',
        title: 'Efficiency Expert',
        description: 'Achieve 90%+ sleep efficiency',
        icon: Zap,
        earned: true,
        progress: 100
      });
    }

    // Emotional balance achievement
    if (emotionData?.summary?.dominant_emotion === 'Neutral' && emotionData?.summary?.stress_ratio < 0.2) {
      result.push({
        id: 'zen-master',
        title: 'Zen Master',
        description: 'Achieve excellent emotional balance with <20% stress',
        icon: Heart,
        earned: true,
        progress: 100
      });
    }

    return result;
  }, [progressMetrics, sleepData, emotionData, circadianData]);

  // Health status calculation
  const healthStatus = useMemo(() => {
    let score = 0;
    let count = 0;
    
    if (sleepData?.main_sleep_metrics?.scores?.overall_score) {
      score += sleepData.main_sleep_metrics.scores.overall_score;
      count++;
    }
    if (emotionData?.summary) {
      const emotionScore = emotionData.summary.dominant_emotion === 'Neutral' 
        ? 80 - (emotionData.summary.stress_ratio * 40)
        : 50 - (emotionData.summary.stress_ratio * 30);
      score += Math.max(0, emotionScore);
      count++;
    }
    if (circadianData?.amplitude) {
      score += Math.min(100, 50 + circadianData.amplitude);
      count++;
    }
    
    const avg = count > 0 ? score / count : 0;
    
    let status, color;
    if (avg >= 80) { status = 'Excellent'; color = '#10b981'; }
    else if (avg >= 65) { status = 'Good'; color = '#6366f1'; }
    else if (avg >= 50) { status = 'Fair'; color = '#f59e0b'; }
    else if (avg > 0) { status = 'Needs Attention'; color = '#ef4444'; }
    else { status = 'No Data'; color = '#64748b'; }
    
    return { score: Math.round(avg), status, color };
  }, [sleepData, emotionData, circadianData]);

  const handleClearData = () => {
    if (window.confirm('Are you sure you want to clear all local analysis data? Backend data will remain.')) {
      clearAllData();
    }
  };

  const earnedCount = achievements.filter(a => a.earned).length;

  return (
    <div className="profile-page detailed" data-testid="profile-page">
      <div className="page-header">
        <h1>User Profile</h1>
        <p>Track your health journey and progress over time</p>
      </div>

      {/* User Profile Card */}
      <section className="profile-hero">
        <div className="profile-card-main">
          <div className="profile-avatar-large">
            {user?.username?.charAt(0).toUpperCase()}
          </div>
          <div className="profile-info">
            <h2>{user?.username}</h2>
            <div className="profile-meta">
              <span><Mail size={14} /> {user?.email}</span>
              <span><Calendar size={14} /> Active for {progressMetrics.daysActive} days</span>
              <span><Activity size={14} /> {progressMetrics.totalAnalyses} analyses</span>
            </div>
          </div>
          <div className="health-score-badge" style={{ backgroundColor: `${healthStatus.color}15`, borderColor: healthStatus.color }}>
            <div className="score-number" style={{ color: healthStatus.color }}>{healthStatus.score}</div>
            <div className="score-label">Health Score</div>
            <div className="score-status" style={{ color: healthStatus.color }}>{healthStatus.status}</div>
          </div>
        </div>
      </section>

      {/* Quick Stats */}
      <section className="quick-stats-section">
        <div className="stats-row">
          <div className="quick-stat">
            <div className="stat-icon total"><Activity size={24} /></div>
            <div className="stat-data">
              <span className="stat-number">{progressMetrics.totalAnalyses}</span>
              <span className="stat-label">Total Analyses</span>
            </div>
          </div>
          <div className="quick-stat">
            <div className="stat-icon sleep"><Moon size={24} /></div>
            <div className="stat-data">
              <span className="stat-number">{progressMetrics.sleepAnalyses}</span>
              <span className="stat-label">Sleep Analyses</span>
            </div>
          </div>
          <div className="quick-stat">
            <div className="stat-icon emotion"><Brain size={24} /></div>
            <div className="stat-data">
              <span className="stat-number">{progressMetrics.emotionAnalyses}</span>
              <span className="stat-label">Emotion Analyses</span>
            </div>
          </div>
          <div className="quick-stat">
            <div className="stat-icon circadian"><Sun size={24} /></div>
            <div className="stat-data">
              <span className="stat-number">{progressMetrics.circadianAnalyses}</span>
              <span className="stat-label">Circadian Analyses</span>
            </div>
          </div>
          <div className="quick-stat">
            <div className="stat-icon achievements"><Trophy size={24} /></div>
            <div className="stat-data">
              <span className="stat-number">{earnedCount}/{achievements.length}</span>
              <span className="stat-label">Achievements</span>
            </div>
          </div>
        </div>
      </section>

      {/* Current Health Metrics */}
      {currentMetrics.length > 0 && (
        <section className="current-metrics-section">
          <h2><Target size={20} /> Current Health Metrics</h2>
          <div className="metrics-cards">
            {currentMetrics.map((metric, i) => {
              const Icon = metric.icon;
              return (
                <div key={i} className={`metric-card-profile ${metric.category}`}>
                  <Icon size={20} />
                  <div className="metric-value">{metric.value}<span className="unit">{metric.unit}</span></div>
                  <div className="metric-label">{metric.label}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Progress Tracking */}
      {progressChartData.length > 1 && (
        <section className="progress-section">
          <div className="section-header">
            <h2><TrendingUp size={20} /> Sleep Score Progress</h2>
            <div className={`trend-indicator ${progressMetrics.sleepTrend}`}>
              {progressMetrics.sleepTrend === 'improving' && <><ArrowUp size={16} /> Improving</>}
              {progressMetrics.sleepTrend === 'declining' && <><ArrowDown size={16} /> Declining</>}
              {progressMetrics.sleepTrend === 'stable' && <><Minus size={16} /> Stable</>}
            </div>
          </div>
          <div className="progress-chart">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={progressChartData}>
                <defs>
                  <linearGradient id="sleepGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="date" tick={{ fill: '#888' }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#888' }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #d4a254' }}
                  labelStyle={{ color: '#d4a254' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="sleepScore" 
                  stroke="#6366f1" 
                  fill="url(#sleepGradient)"
                  strokeWidth={2}
                  name="Sleep Score"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Achievements */}
      <section className="achievements-section">
        <h2><Award size={20} /> Achievements ({earnedCount}/{achievements.length} Unlocked)</h2>
        <div className="achievements-grid">
          {achievements.map((achievement) => {
            const Icon = achievement.icon;
            return (
              <div 
                key={achievement.id} 
                className={`achievement-card-detailed ${achievement.earned ? 'earned' : 'locked'}`}
              >
                <div className="achievement-icon-wrap">
                  <Icon size={28} />
                  {achievement.earned && <CheckCircle size={16} className="earned-check" />}
                </div>
                <h4>{achievement.title}</h4>
                <p>{achievement.description}</p>
                {!achievement.earned && (
                  <div className="achievement-progress">
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${achievement.progress}%` }}></div>
                    </div>
                    <span className="progress-text">{achievement.progress.toFixed(0)}%</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Activity */}
      <section className="activity-section">
        <h2><Clock size={20} /> Recent Activity</h2>
        {allHistory.length > 0 ? (
          <div className="activity-timeline">
            {allHistory.slice(0, 15).map((entry, index) => {
              const type = entry.type || entry.file_type;
              const date = entry.timestamp || entry.created_at;
              return (
                <div key={index} className="activity-entry">
                  <div className={`activity-dot ${type}`}>
                    {type === 'sleep' && <Moon size={14} />}
                    {type === 'emotion' && <Brain size={14} />}
                    {type === 'circadian' && <Sun size={14} />}
                  </div>
                  <div className="activity-content">
                    <span className="activity-type">{type?.charAt(0).toUpperCase() + type?.slice(1)} Analysis</span>
                    <span className="activity-time">
                      {date ? format(new Date(date), 'MMM dd, yyyy - HH:mm') : 'Unknown date'}
                    </span>
                    {type === 'sleep' && (entry.data?.main_sleep_metrics?.scores?.overall_score || entry.summary?.main_sleep_metrics?.scores?.overall_score) && (
                      <span className="activity-score">
                        Score: {(entry.data?.main_sleep_metrics?.scores?.overall_score || entry.summary?.main_sleep_metrics?.scores?.overall_score)?.toFixed(0)}/100
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="no-activity">
            <p>No analysis history yet. Start by uploading your data!</p>
            <button className="primary-btn" onClick={() => navigate('/app/input')}>Upload Data</button>
          </div>
        )}
      </section>

      {/* Data Management */}
      <section className="data-section">
        <h2><Settings size={20} /> Data Management</h2>
        <div className="data-actions">
          <div className="data-card">
            <div className="data-info">
              <h3>Clear Local Data</h3>
              <p>Remove locally cached analysis data. Your data on the server will remain.</p>
            </div>
            <button className="danger-btn" onClick={handleClearData}>
              <Trash2 size={16} /> Clear Local Data
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ProfilePage;
