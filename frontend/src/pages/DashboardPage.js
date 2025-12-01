import React, { useEffect, useState } from 'react';
import { useAuth, useAnalysis } from '../App';
import { useNavigate } from 'react-router-dom';
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, 
  AreaChart, Area, ComposedChart, Scatter, ReferenceLine
} from 'recharts';
import { 
  RefreshCw, Moon, Brain, Clock, Activity, TrendingUp, AlertTriangle,
  Zap, Target, Heart, Sun, Sunrise, Sunset, Battery, Gauge, BarChart2,
  PieChart as PieChartIcon, Timer, Waves, Eye, Coffee
} from 'lucide-react';

const COLORS = {
  primary: '#d4a254',
  secondary: '#c4883a',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
  info: '#6366f1',
  purple: '#8b5cf6',
  pink: '#ec4899',
  cyan: '#06b6d4',
  stages: {
    W: '#64748b',
    N1: '#a78bfa',
    N2: '#8b5cf6',
    N3: '#6366f1',
    REM: '#ec4899'
  }
};

const DashboardPage = () => {
  const navigate = useNavigate();
  const { token, BACKEND_URL } = useAuth();
  const { sleepData, emotionData, circadianData, fusionData, setFusionData, setSleepData, setEmotionData, setCircadianData } = useAnalysis();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchFusionData = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`${BACKEND_URL}/fusion`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setFusionData(data);
        
        if (data.fusion_summary) {
          if (data.fusion_summary.sleep) setSleepData(data.fusion_summary.sleep);
          if (data.fusion_summary.emotion) setEmotionData(data.fusion_summary.emotion);
          if (data.fusion_summary.circadian) setCircadianData(data.fusion_summary.circadian);
        }
      }
    } catch (err) {
      setError('Failed to fetch data');
      console.error('Fusion fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFusionData();
  }, [token]);

  const hasAnyData = sleepData || emotionData || circadianData || (fusionData?.fusion_summary && Object.keys(fusionData.fusion_summary).length > 0);

  // Calculate comprehensive health score
  const calculateHealthScore = () => {
    let scores = [];
    
    if (sleepData?.main_sleep_metrics?.scores) {
      const s = sleepData.main_sleep_metrics.scores;
      scores.push(s.overall_score);
    }
    if (emotionData?.summary) {
      const emotionScore = emotionData.summary.dominant_emotion === 'Neutral' 
        ? 85 - (emotionData.summary.stress_ratio * 50)
        : 50 - (emotionData.summary.stress_ratio * 30);
      scores.push(Math.max(0, Math.min(100, emotionScore)));
    }
    if (circadianData?.amplitude) {
      scores.push(Math.min(100, 50 + circadianData.amplitude));
    }
    
    return scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  };

  // Sleep stage data for pie chart
  const sleepStageData = sleepData?.main_sleep_metrics?.stage_percentages ? 
    Object.entries(sleepData.main_sleep_metrics.stage_percentages)
      .filter(([name]) => name !== 'W')
      .map(([name, value]) => ({
        name: name === 'REM' ? 'REM' : `Stage ${name}`,
        value: parseFloat(value),
        fill: COLORS.stages[name]
      })) : [];

  // Sleep scores bar data
  const sleepScoresData = sleepData?.main_sleep_metrics?.scores ? [
    { metric: 'Efficiency', score: sleepData.main_sleep_metrics.scores.efficiency_score, benchmark: 85, fill: COLORS.success },
    { metric: 'Deep Sleep', score: sleepData.main_sleep_metrics.scores.deep_sleep_score, benchmark: 20, fill: COLORS.info },
    { metric: 'REM', score: sleepData.main_sleep_metrics.scores.rem_sleep_score, benchmark: 20, fill: COLORS.pink },
    { metric: 'Continuity', score: sleepData.main_sleep_metrics.scores.continuity_score, benchmark: 90, fill: COLORS.purple },
    { metric: 'Overall', score: sleepData.main_sleep_metrics.scores.overall_score, benchmark: 70, fill: COLORS.primary }
  ] : [];

  // Sleep architecture data
  const sleepArchitectureData = sleepData?.main_sleep_metrics?.stage_counts ? [
    { stage: 'Wake', epochs: sleepData.main_sleep_metrics.stage_counts.W || 0, minutes: (sleepData.main_sleep_metrics.stage_counts.W || 0) * 0.5, fill: COLORS.stages.W },
    { stage: 'N1 (Light)', epochs: sleepData.main_sleep_metrics.stage_counts.N1 || 0, minutes: (sleepData.main_sleep_metrics.stage_counts.N1 || 0) * 0.5, fill: COLORS.stages.N1 },
    { stage: 'N2 (Light)', epochs: sleepData.main_sleep_metrics.stage_counts.N2 || 0, minutes: (sleepData.main_sleep_metrics.stage_counts.N2 || 0) * 0.5, fill: COLORS.stages.N2 },
    { stage: 'N3 (Deep)', epochs: sleepData.main_sleep_metrics.stage_counts.N3 || 0, minutes: (sleepData.main_sleep_metrics.stage_counts.N3 || 0) * 0.5, fill: COLORS.stages.N3 },
    { stage: 'REM', epochs: sleepData.main_sleep_metrics.stage_counts.REM || 0, minutes: (sleepData.main_sleep_metrics.stage_counts.REM || 0) * 0.5, fill: COLORS.stages.REM }
  ] : [];

  // Stage stability data
  const stageStabilityData = sleepData?.main_sleep_metrics?.stage_stability ? 
    Object.entries(sleepData.main_sleep_metrics.stage_stability).map(([stage, data]) => ({
      stage,
      avgDuration: data.mean_duration_minutes,
      bouts: data.count,
      fill: COLORS.stages[stage] || COLORS.info
    })) : [];

  // Radar data for overall metrics
  const radarData = [
    { subject: 'Sleep Quality', A: sleepData?.main_sleep_metrics?.scores?.overall_score || 0, fullMark: 100 },
    { subject: 'Deep Sleep', A: sleepData?.main_sleep_metrics?.scores?.deep_sleep_score || 0, fullMark: 100 },
    { subject: 'REM Sleep', A: sleepData?.main_sleep_metrics?.scores?.rem_sleep_score || 0, fullMark: 100 },
    { subject: 'Efficiency', A: sleepData?.main_sleep_metrics?.scores?.efficiency_score || 0, fullMark: 100 },
    { subject: 'Continuity', A: sleepData?.main_sleep_metrics?.scores?.continuity_score || 0, fullMark: 100 },
    { subject: 'Emotional', A: emotionData ? (emotionData.summary?.dominant_emotion === 'Neutral' ? 80 : 40) : 0, fullMark: 100 },
    { subject: 'Circadian', A: circadianData ? Math.min(100, 50 + (circadianData.amplitude || 0)) : 0, fullMark: 100 }
  ];

  // Debug log to see the actual emotion data structure
  useEffect(() => {
    if (emotionData) {
      console.log('Emotion Data:', JSON.stringify(emotionData, null, 2));
    }
  }, [emotionData]);

  // Emotion distribution - handle multiple possible data structures
  const emotionDistData = React.useMemo(() => {
    try {
      // Check for data in various possible locations
      const distribution = emotionData?.summary?.distribution || 
                         emotionData?.distribution ||
                         emotionData?.data?.summary?.distribution ||
                         {};
      
      if (typeof distribution === 'object' && Object.keys(distribution).length > 0) {
        const entries = Object.entries(distribution);
        const validEntries = entries
          .filter(([_, value]) => value != null && !isNaN(Number(value)) && Number(value) > 0);
        
        if (validEntries.length > 0) {
          return validEntries.map(([name, value]) => ({
            name: String(name || 'Unknown'),
            value: Math.max(0, Number(value)),
            fill: String(name).toLowerCase().includes('stress') ? COLORS.danger : COLORS.success
          }));
        }
      }
      
      // Fallback to empty data with a single entry
      return [{ name: 'No Data', value: 1, fill: COLORS.secondary }];
    } catch (error) {
      console.error('Error processing emotion data:', error);
      return [{ name: 'Error', value: 1, fill: COLORS.danger }];
    }
  }, [emotionData]);

  // Debug: Log the emotion data
  console.log('emotionData:', emotionData);
  
  // Get summary values with fallbacks from multiple possible locations
  const emotionSummary = emotionData?.summary || emotionData?.data?.summary || {};
  console.log('emotionSummary:', emotionSummary);
  
  // Extract dominant emotion with fallback - check both root level and summary
  const dominantEmotion = (
    emotionData?.dominant_emotion || 
    emotionSummary.dominant_emotion || 
    'Neutral'
  ).toString();
  
  // Extract confidence with multiple fallbacks and better error handling
  let dominantConfidence = 0;
  try {
    // Try to get confidence from the most common locations
    // 1. Check root level of emotionData first (where it actually is)
    if (emotionData?.dominant_confidence !== undefined && emotionData.dominant_confidence !== null) {
      dominantConfidence = parseFloat(emotionData.dominant_confidence);
      console.log('Using dominant_confidence from emotionData root:', dominantConfidence);
    } 
    // 2. Check summary object
    else if (emotionSummary.dominant_confidence !== undefined && emotionSummary.dominant_confidence !== null) {
      dominantConfidence = parseFloat(emotionSummary.dominant_confidence);
      console.log('Using dominant_confidence from summary:', dominantConfidence);
    } 
    // 3. Other possible locations as fallbacks
    else if (emotionData?.confidence !== undefined && emotionData.confidence !== null) {
      dominantConfidence = parseFloat(emotionData.confidence);
      console.log('Using confidence from emotionData:', dominantConfidence);
    } else if (emotionData?.data?.confidence !== undefined && emotionData.data.confidence !== null) {
      dominantConfidence = parseFloat(emotionData.data.confidence);
      console.log('Using confidence from emotionData.data:', dominantConfidence);
    }
    
    // Ensure the value is a valid number between 0 and 100
    if (isNaN(dominantConfidence)) {
      console.warn('Invalid confidence value, defaulting to 0');
      dominantConfidence = 0;
    } else {
      dominantConfidence = Math.max(0, Math.min(100, dominantConfidence));
    }
  } catch (error) {
    console.error('Error processing confidence value:', error);
    dominantConfidence = 0;
  }
  
  // Extract stress ratio with multiple fallbacks
  let stressRatio = 0;
  if (emotionSummary.stress_ratio !== undefined) {
    stressRatio = Number(emotionSummary.stress_ratio) || 0;
  } else if (emotionData?.stress_ratio !== undefined) {
    stressRatio = Number(emotionData.stress_ratio) || 0;
  }
  
  // Ensure values are within valid ranges
  const displayConfidence = Math.min(100, Math.max(0, dominantConfidence));
  const displayStressRatio = Math.min(1, Math.max(0, stressRatio));
  
  // Get sample count from distribution data if available
  const sampleCount = emotionSummary.samples_analyzed || 
                     (emotionDistData.length > 0 ? 
                       emotionDistData.reduce((sum, item) => sum + item.value, 0) : 0);

  // Sleep cycle simulation (based on estimated cycles)
  const generateSleepCycleData = () => {
    if (!sleepData?.main_sleep_metrics) return [];
    const cycles = sleepData.main_sleep_metrics.estimated_cycles || 5;
    const data = [];
    for (let i = 0; i < cycles; i++) {
      const cycleStart = i * 90;
      data.push(
        { time: cycleStart, stage: 1, depth: 20 },
        { time: cycleStart + 10, stage: 2, depth: 40 },
        { time: cycleStart + 25, stage: 3, depth: 80 },
        { time: cycleStart + 45, stage: 3, depth: 90 },
        { time: cycleStart + 60, stage: 2, depth: 50 },
        { time: cycleStart + 75, stage: 4, depth: 30 },
        { time: cycleStart + 85, stage: 1, depth: 15 }
      );
    }
    return data;
  };

  const sleepCycleData = generateSleepCycleData();

  // Health score color
  const getScoreColor = (score) => {
    if (score >= 80) return COLORS.success;
    if (score >= 60) return COLORS.primary;
    if (score >= 40) return COLORS.warning;
    return COLORS.danger;
  };

  // Get rating text
  const getRating = (score) => {
    if (score >= 85) return 'Excellent';
    if (score >= 70) return 'Good';
    if (score >= 55) return 'Fair';
    if (score >= 40) return 'Poor';
    return 'Very Poor';
  };

  const healthScore = calculateHealthScore();

  if (loading && !hasAnyData) {
    return (
      <div className="dashboard-page" data-testid="dashboard-page">
        <div className="page-header"><h1>Dashboard</h1><p>Loading your health analytics...</p></div>
        <div className="no-data-message">
          <RefreshCw size={48} className="spin" style={{ color: COLORS.primary }} />
          <h2>Loading Analysis Data...</h2>
        </div>
      </div>
    );
  }

  if (!hasAnyData) {
    return (
      <div className="dashboard-page" data-testid="dashboard-page">
        <div className="page-header"><h1>Dashboard</h1><p>Your comprehensive health analytics</p></div>
        <div className="no-data-message">
          <AlertTriangle size={48} />
          <h2>No Analysis Data Available</h2>
          <p>Upload your biometric data to see detailed insights.</p>
          <button className="primary-btn" onClick={() => navigate('/app/input')}>Upload Data</button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-page detailed" data-testid="dashboard-page">
      <div className="page-header">
        <div>
          <h1>Health Dashboard</h1>
          <p>Comprehensive analysis of your biometric data</p>
        </div>
        <button className="refresh-btn" onClick={fetchFusionData} disabled={loading}>
          <RefreshCw size={18} className={loading ? 'spin' : ''} /> Refresh
        </button>
      </div>

      {/* Top Stats Row */}
      <div className="stats-overview">
        <div className="main-score-card">
          <div className="score-ring" style={{ '--score': healthScore, '--color': getScoreColor(healthScore) }}>
            <div className="score-inner">
              <span className="score-number">{healthScore}</span>
              <span className="score-label">Health Score</span>
            </div>
          </div>
          <div className="score-details">
            <h3>Overall Health: <span style={{ color: getScoreColor(healthScore) }}>{getRating(healthScore)}</span></h3>
            <div className="score-breakdown-mini">
              {sleepData && <div className="mini-stat"><Moon size={14} /> Sleep: {sleepData.main_sleep_metrics?.scores?.overall_score?.toFixed(0)}%</div>}
              {emotionData && <div className="mini-stat"><Brain size={14} /> Emotion: {emotionData.summary?.dominant_emotion}</div>}
              {circadianData && <div className="mini-stat"><Sun size={14} /> Rhythm: {circadianData.chronotype}</div>}
            </div>
          </div>
        </div>

        {sleepData && (
          <>
            <div className="stat-card">
              <div className="stat-icon sleep"><Timer size={24} /></div>
              <div className="stat-info">
                <span className="stat-value">{sleepData.main_sleep_metrics?.total_sleep_minutes?.toFixed(0)}</span>
                <span className="stat-unit">min</span>
                <span className="stat-label">Total Sleep</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon efficiency"><Gauge size={24} /></div>
              <div className="stat-info">
                <span className="stat-value">{sleepData.main_sleep_metrics?.['sleep_efficiency_%']?.toFixed(1)}</span>
                <span className="stat-unit">%</span>
                <span className="stat-label">Efficiency</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon cycles"><Waves size={24} /></div>
              <div className="stat-info">
                <span className="stat-value">{sleepData.main_sleep_metrics?.estimated_cycles}</span>
                <span className="stat-unit">cycles</span>
                <span className="stat-label">Sleep Cycles</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon deep"><Zap size={24} /></div>
              <div className="stat-info">
                <span className="stat-value">{sleepData.main_sleep_metrics?.stage_percentages?.N3?.toFixed(1)}</span>
                <span className="stat-unit">%</span>
                <span className="stat-label">Deep Sleep</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Radar Chart - Overall Profile */}
      <div className="chart-section full-width">
        <div className="section-header">
          <h2><Activity size={20} /> Health Profile Overview</h2>
          <span className="section-subtitle">Multi-dimensional health assessment</span>
        </div>
        <div className="chart-container large">
          <ResponsiveContainer width="100%" height={400}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#333" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#888', fontSize: 12 }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#666' }} />
              <Radar name="Your Profile" dataKey="A" stroke={COLORS.primary} fill={COLORS.primary} fillOpacity={0.4} strokeWidth={2} />
              <Radar name="Optimal" dataKey="fullMark" stroke={COLORS.success} fill="none" strokeDasharray="5 5" strokeOpacity={0.5} />
              <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: `1px solid ${COLORS.primary}` }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Sleep Analysis Section */}
      {sleepData && (
        <div className="analysis-section sleep-detailed">
          <div className="section-header">
            <h2><Moon size={20} /> Sleep Analysis</h2>
            <span className="section-subtitle">Detailed breakdown of your sleep architecture</span>
          </div>

          <div className="charts-grid three-col">
            {/* Sleep Stage Distribution */}
            <div className="chart-card">
              <h3><PieChartIcon size={16} /> Sleep Stage Distribution</h3>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={sleepStageData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={3} dataKey="value"
                    label={({ name, value }) => `${name}: ${value.toFixed(1)}%`} labelLine={false}>
                    {sleepStageData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                  <Tooltip formatter={(value) => `${value.toFixed(1)}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Sleep Quality Scores */}
            <div className="chart-card">
              <h3><BarChart2 size={16} /> Quality Scores vs Benchmark</h3>
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={sleepScoresData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#888' }} />
                  <YAxis dataKey="metric" type="category" tick={{ fill: '#888' }} width={80} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
                  <Bar dataKey="score" fill={COLORS.info} radius={[0, 4, 4, 0]} name="Your Score" />
                  <Scatter dataKey="benchmark" fill={COLORS.success} name="Benchmark" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Sleep Architecture */}
            <div className="chart-card">
              <h3><Waves size={16} /> Sleep Architecture (Minutes)</h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={sleepArchitectureData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis dataKey="stage" tick={{ fill: '#888', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#888' }} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
                  <Bar dataKey="minutes" radius={[4, 4, 0, 0]}>
                    {sleepArchitectureData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sleep Cycle Visualization */}
          <div className="chart-card wide">
            <h3><Waves size={16} /> Sleep Cycle Pattern (Simulated)</h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={sleepCycleData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="time" tick={{ fill: '#888' }} label={{ value: 'Minutes', fill: '#888', position: 'bottom' }} />
                <YAxis tick={{ fill: '#888' }} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
                <Area type="monotone" dataKey="depth" stroke={COLORS.info} fill={COLORS.info} fillOpacity={0.3} />
                <ReferenceLine y={70} stroke={COLORS.success} strokeDasharray="5 5" label={{ value: 'Deep Sleep', fill: '#888' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Detailed Sleep Metrics */}
          <div className="metrics-detailed-grid">
            <div className="metric-detail-card">
              <div className="metric-header"><Timer size={18} /> Sleep Duration</div>
              <div className="metric-main-value">{(sleepData.main_sleep_metrics?.total_sleep_minutes / 60).toFixed(1)} hrs</div>
              <div className="metric-sub">Target: 7-9 hours</div>
              <div className={`metric-status ${sleepData.main_sleep_metrics?.total_sleep_minutes >= 420 ? 'good' : 'warning'}`}>
                {sleepData.main_sleep_metrics?.total_sleep_minutes >= 420 ? 'Optimal' : 'Below Target'}
              </div>
            </div>
            <div className="metric-detail-card">
              <div className="metric-header"><Sunrise size={18} /> Sleep Onset</div>
              <div className="metric-main-value">{sleepData.main_sleep_metrics?.sleep_onset_latency_minutes?.toFixed(0)} min</div>
              <div className="metric-sub">Target: &lt; 20 min</div>
              <div className={`metric-status ${sleepData.main_sleep_metrics?.sleep_onset_latency_minutes <= 20 ? 'good' : 'warning'}`}>
                {sleepData.main_sleep_metrics?.sleep_onset_latency_minutes <= 20 ? 'Healthy' : 'Elevated'}
              </div>
            </div>
            <div className="metric-detail-card">
              <div className="metric-header"><Eye size={18} /> WASO</div>
              <div className="metric-main-value">{sleepData.main_sleep_metrics?.waso_minutes?.toFixed(0)} min</div>
              <div className="metric-sub">Target: &lt; 30 min</div>
              <div className={`metric-status ${sleepData.main_sleep_metrics?.waso_minutes <= 30 ? 'good' : 'warning'}`}>
                {sleepData.main_sleep_metrics?.waso_minutes <= 30 ? 'Good' : 'High'}
              </div>
            </div>
            <div className="metric-detail-card">
              <div className="metric-header"><Moon size={18} /> REM Latency</div>
              <div className="metric-main-value">{sleepData.main_sleep_metrics?.rem_latency_minutes?.toFixed(0) || 'N/A'} min</div>
              <div className="metric-sub">Normal: 70-120 min</div>
              <div className={`metric-status ${(sleepData.main_sleep_metrics?.rem_latency_minutes >= 70 && sleepData.main_sleep_metrics?.rem_latency_minutes <= 120) ? 'good' : 'info'}`}>
                {sleepData.main_sleep_metrics?.rem_latency_minutes ? 'Recorded' : 'N/A'}
              </div>
            </div>
            <div className="metric-detail-card">
              <div className="metric-header"><Activity size={18} /> Fragmentation</div>
              <div className="metric-main-value">{(sleepData.main_sleep_metrics?.fragmentation_index * 100).toFixed(1)}%</div>
              <div className="metric-sub">Lower is better</div>
              <div className={`metric-status ${sleepData.main_sleep_metrics?.fragmentation_index < 0.15 ? 'good' : 'warning'}`}>
                {sleepData.main_sleep_metrics?.fragmentation_index < 0.15 ? 'Low' : 'Elevated'}
              </div>
            </div>
            <div className="metric-detail-card">
              <div className="metric-header"><Zap size={18} /> Stage Transitions</div>
              <div className="metric-main-value">{sleepData.main_sleep_metrics?.transitions}</div>
              <div className="metric-sub">Per night</div>
              <div className={`metric-status ${sleepData.main_sleep_metrics?.transitions < 50 ? 'good' : 'warning'}`}>
                {sleepData.main_sleep_metrics?.transitions < 50 ? 'Normal' : 'Elevated'}
              </div>
            </div>
          </div>

          {/* Stage Stability */}
          {stageStabilityData.length > 0 && (
            <div className="chart-card wide">
              <h3><Target size={16} /> Stage Stability (Avg Duration per Bout)</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={stageStabilityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis dataKey="stage" tick={{ fill: '#888' }} />
                  <YAxis tick={{ fill: '#888' }} label={{ value: 'Minutes', angle: -90, position: 'insideLeft', fill: '#888' }} />
                  <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
                  <Bar dataKey="avgDuration" name="Avg Duration" radius={[4, 4, 0, 0]}>
                    {stageStabilityData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Emotion Analysis Section */}
      {emotionData && (
        <div className="analysis-section emotion-detailed">
          <div className="section-header">
            <h2><Brain size={20} /> Emotional State Analysis</h2>
            <span className="section-subtitle">Stress and emotional pattern detection</span>
          </div>

          <div className="charts-grid two-col">
            <div className="chart-card">
              <h3>Emotion Distribution</h3>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={emotionDistData} cx="50%" cy="50%" outerRadius={80} dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}>
                    {emotionDistData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card emotion-summary">
              <h3>Analysis Summary</h3>
              <div className="emotion-metrics">
                <div className="emotion-metric">
                  <span className="label">Dominant State</span>
                  <span className={`value ${String(dominantEmotion).toLowerCase()}`}>
                    {dominantEmotion}
                  </span>
                </div>
                <div className="emotion-metric">
                  <span className="label">Confidence</span>
                  <span className="value">
                    {displayConfidence.toFixed(1)}%
                  </span>
                </div>
                <div className="emotion-metric">
                  <span className="label">Stress Ratio</span>
                  <span className="value stress">
                    {(displayStressRatio * 100).toFixed(1)}%
                  </span>
                </div>
                {sampleCount > 0 && (
                  <div className="emotion-metric">
                    <span className="label">Samples</span>
                    <span className="value">
                      {sampleCount}
                    </span>
                  </div>
                )}
                <div className="emotion-metric">
                  <span className="label">Samples</span>
                  <span className="value">{emotionData.summary?.samples_analyzed}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Circadian Analysis Section */}
      {circadianData && (
        <div className="analysis-section circadian-detailed">
          <div className="section-header">
            <h2><Sun size={20} /> Circadian Rhythm Analysis</h2>
            <span className="section-subtitle">Cosinor model fit and body clock pattern analysis</span>
          </div>

          {/* Chronotype and Key Metrics Row */}
          <div className="circadian-top-row">
            <div className="chronotype-display-large">
              <div className={`chronotype-icon ${circadianData.chronotype?.toLowerCase()}`}>
                {circadianData.chronotype === 'Morning' && <Sunrise size={48} />}
                {circadianData.chronotype === 'Intermediate' && <Sun size={48} />}
                {circadianData.chronotype === 'Evening' && <Sunset size={48} />}
              </div>
              <h3>{circadianData.chronotype} Type</h3>
              <p className="chronotype-desc">
                {circadianData.chronotype === 'Morning' && "Early bird - Peak performance 6AM-12PM"}
                {circadianData.chronotype === 'Intermediate' && "Balanced rhythm - Flexible schedule"}
                {circadianData.chronotype === 'Evening' && "Night owl - Peak performance 4PM-10PM"}
              </p>
              {circadianData.rhythm_strength && (
                <span className={`rhythm-badge ${circadianData.rhythm_strength?.toLowerCase().replace(' ', '-')}`}>
                  {circadianData.rhythm_strength} Rhythm
                </span>
              )}
            </div>

            <div className="circadian-key-metrics">
              <div className="key-metric-card">
                <div className="metric-icon"><Clock size={20} /></div>
                <div className="metric-content">
                  <span className="metric-value">{circadianData.acrophase_time || `${Math.floor(circadianData.acrophase_shift/60)}:${String(Math.round(circadianData.acrophase_shift%60)).padStart(2,'0')}`}</span>
                  <span className="metric-label">Peak Time (Acrophase)</span>
                </div>
              </div>
              <div className="key-metric-card">
                <div className="metric-icon"><Sunset size={20} /></div>
                <div className="metric-content">
                  <span className="metric-value">{circadianData.bathyphase_time || `${Math.floor(((circadianData.acrophase_shift + 720) % 1440)/60)}:${String(Math.round(((circadianData.acrophase_shift + 720) % 1440)%60)).padStart(2,'0')}`}</span>
                  <span className="metric-label">Low Time (Bathyphase)</span>
                </div>
              </div>
              <div className="key-metric-card">
                <div className="metric-icon"><Activity size={20} /></div>
                <div className="metric-content">
                  <span className="metric-value">{circadianData.mesor?.toFixed(1)}</span>
                  <span className="metric-label">Mesor (Baseline)</span>
                </div>
              </div>
              <div className="key-metric-card">
                <div className="metric-icon"><TrendingUp size={20} /></div>
                <div className="metric-content">
                  <span className="metric-value">{circadianData.amplitude?.toFixed(1)}</span>
                  <span className="metric-label">Amplitude</span>
                </div>
              </div>
            </div>
          </div>

          {/* Cosinor Fit Chart */}
          {circadianData.cosinor_curve && circadianData.cosinor_curve.length > 0 && (
            <div className="chart-card wide">
              <h3><Waves size={16} /> Cosinor Rhythm Fit (24-Hour Pattern)</h3>
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={circadianData.cosinor_curve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis 
                    dataKey="hour" 
                    tick={{ fill: '#888' }} 
                    tickFormatter={(v) => `${Math.floor(v)}:00`}
                    domain={[0, 24]}
                    ticks={[0, 3, 6, 9, 12, 15, 18, 21, 24]}
                  />
                  <YAxis tick={{ fill: '#888' }} label={{ value: 'Activity Level', angle: -90, position: 'insideLeft', fill: '#888' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #d4a254' }}
                    formatter={(value, name) => [value.toFixed(2), name === 'fitted' ? 'Cosinor Fit' : name]}
                    labelFormatter={(v) => `Time: ${Math.floor(v)}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`}
                  />
                  <ReferenceLine y={circadianData.mesor} stroke={COLORS.success} strokeDasharray="5 5" label={{ value: 'Mesor', fill: '#888', position: 'right' }} />
                  <ReferenceLine x={circadianData.acrophase_shift / 60} stroke={COLORS.danger} strokeDasharray="3 3" label={{ value: 'Peak', fill: '#ef4444', position: 'top' }} />
                  <Area type="monotone" dataKey="fitted" stroke={COLORS.primary} fill={COLORS.primary} fillOpacity={0.3} strokeWidth={3} name="Cosinor Fit" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Raw Data with Fit Overlay */}
          {circadianData.raw_data && circadianData.raw_data.length > 0 && (
            <div className="chart-card wide">
              <h3><BarChart2 size={16} /> Activity Data vs Cosinor Model</h3>
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={circadianData.raw_data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis 
                    dataKey="hour" 
                    tick={{ fill: '#888' }} 
                    tickFormatter={(v) => `${Math.floor(v)}:00`}
                    domain={[0, 24]}
                  />
                  <YAxis tick={{ fill: '#888' }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                    formatter={(value, name) => [value.toFixed(2), name === 'activity' ? 'Actual Activity' : 'Model Fit']}
                  />
                  <Scatter dataKey="activity" fill={COLORS.info} fillOpacity={0.5} name="Actual Activity" />
                  <Line type="monotone" dataKey="fitted" stroke={COLORS.primary} strokeWidth={2} dot={false} name="Model Fit" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Hourly Activity Pattern */}
          {circadianData.hourly_averages && circadianData.hourly_averages.length > 0 && (
            <div className="charts-grid two-col">
              <div className="chart-card">
                <h3><BarChart2 size={16} /> Hourly Activity Averages</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={circadianData.hourly_averages}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="hour" tick={{ fill: '#888' }} tickFormatter={(v) => `${v}h`} />
                    <YAxis tick={{ fill: '#888' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }} />
                    <Bar dataKey="activity" fill={COLORS.purple} radius={[2, 2, 0, 0]} name="Avg Activity">
                      {circadianData.hourly_averages.map((entry, i) => (
                        <Cell 
                          key={i} 
                          fill={entry.hour >= Math.floor(circadianData.acrophase_shift/60) - 2 && 
                                entry.hour <= Math.floor(circadianData.acrophase_shift/60) + 2 
                                ? COLORS.primary : COLORS.purple} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Model Quality Metrics */}
              <div className="chart-card cosinor-quality">
                <h3><Target size={16} /> Cosinor Model Quality</h3>
                <div className="quality-metrics">
                  <div className="quality-metric">
                    <div className="quality-header">
                      <span className="quality-label">R² (Variance Explained)</span>
                      <span className={`quality-badge ${circadianData.fit_quality?.toLowerCase() || 'fair'}`}>
                        {circadianData.fit_quality || 'N/A'}
                      </span>
                    </div>
                    <div className="quality-bar">
                      <div className="quality-fill" style={{ width: `${(circadianData.r_squared || 0) * 100}%` }}></div>
                    </div>
                    <span className="quality-value">{((circadianData.r_squared || 0) * 100).toFixed(1)}%</span>
                  </div>
                  <div className="quality-metric">
                    <div className="quality-header">
                      <span className="quality-label">RMSE (Fit Error)</span>
                    </div>
                    <span className="quality-value large">{circadianData.rmse?.toFixed(3)}</span>
                  </div>
                  <div className="quality-metric">
                    <div className="quality-header">
                      <span className="quality-label">Relative Amplitude</span>
                    </div>
                    <span className="quality-value large">{circadianData.relative_amplitude?.toFixed(1)}%</span>
                  </div>
                  <div className="quality-metric">
                    <div className="quality-header">
                      <span className="quality-label">Data Points</span>
                    </div>
                    <span className="quality-value large">{circadianData.data_points || 'N/A'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Detailed Parameter Cards */}
          <div className="circadian-params-detailed">
            <div className="param-card-detailed">
              <div className="param-icon"><Activity size={24} /></div>
              <div className="param-info">
                <span className="param-value">{circadianData.mesor?.toFixed(2)}</span>
                <span className="param-label">Mesor</span>
                <span className="param-desc">24-hour rhythm-adjusted mean (baseline activity level)</span>
                {circadianData.mesor_se && <span className="param-se">SE: ±{circadianData.mesor_se.toFixed(2)}</span>}
              </div>
            </div>
            <div className="param-card-detailed">
              <div className="param-icon"><TrendingUp size={24} /></div>
              <div className="param-info">
                <span className="param-value">{circadianData.amplitude?.toFixed(2)}</span>
                <span className="param-label">Amplitude</span>
                <span className="param-desc">Half the peak-to-trough difference (rhythm strength)</span>
                {circadianData.amplitude_se && <span className="param-se">SE: ±{circadianData.amplitude_se.toFixed(2)}</span>}
              </div>
            </div>
            <div className="param-card-detailed">
              <div className="param-icon"><Clock size={24} /></div>
              <div className="param-info">
                <span className="param-value">{circadianData.acrophase_time || `${Math.floor(circadianData.acrophase_shift/60)}:${String(Math.round(circadianData.acrophase_shift%60)).padStart(2,'0')}`}</span>
                <span className="param-label">Acrophase</span>
                <span className="param-desc">Time of peak activity ({circadianData.acrophase_shift?.toFixed(0)} minutes from midnight)</span>
                {circadianData.acrophase_se && <span className="param-se">SE: ±{circadianData.acrophase_se.toFixed(0)} min</span>}
              </div>
            </div>
            <div className="param-card-detailed">
              <div className="param-icon"><Timer size={24} /></div>
              <div className="param-info">
                <span className="param-value">24h</span>
                <span className="param-label">Period</span>
                <span className="param-desc">Fixed circadian period (1440 minutes)</span>
              </div>
            </div>
          </div>

          {/* Activity Statistics */}
          {circadianData.activity_mean !== undefined && (
            <div className="activity-stats">
              <h4>Activity Statistics</h4>
              <div className="stats-row-circadian">
                <div className="stat-mini">
                  <span className="stat-label">Mean</span>
                  <span className="stat-value">{circadianData.activity_mean?.toFixed(2)}</span>
                </div>
                <div className="stat-mini">
                  <span className="stat-label">Std Dev</span>
                  <span className="stat-value">{circadianData.activity_std?.toFixed(2)}</span>
                </div>
                <div className="stat-mini">
                  <span className="stat-label">Min</span>
                  <span className="stat-value">{circadianData.activity_min?.toFixed(2)}</span>
                </div>
                <div className="stat-mini">
                  <span className="stat-label">Max</span>
                  <span className="stat-value">{circadianData.activity_max?.toFixed(2)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
