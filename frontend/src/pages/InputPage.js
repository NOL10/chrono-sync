import React, { useState, useRef } from 'react';
import { useAuth, useAnalysis } from '../App';
import { Upload, FileText, CheckCircle, AlertCircle, Loader, Moon, Brain, Clock } from 'lucide-react';

const InputPage = () => {
  const { token, BACKEND_URL } = useAuth();
  const { 
    setSleepData, setEmotionData, setCircadianData, 
    addToHistory, sleepData, emotionData, circadianData 
  } = useAnalysis();

  const [uploadStatus, setUploadStatus] = useState({
    sleep: { loading: false, success: false, error: null },
    emotion: { loading: false, success: false, error: null },
    circadian: { loading: false, success: false, error: null }
  });

  const sleepInputRef = useRef(null);
  const emotionInputRef = useRef(null);
  const circadianInputRef = useRef(null);

  const uploadFile = async (file, type, endpoint) => {
    setUploadStatus(prev => ({
      ...prev,
      [type]: { loading: true, success: false, error: null }
    }));

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${BACKEND_URL}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Upload failed');
      }

      const result = await response.json();
      
      // Store the data based on type
      if (type === 'sleep') {
        setSleepData(result.data);
        addToHistory('sleep', result.data);
      } else if (type === 'emotion') {
        setEmotionData(result.data);
        addToHistory('emotion', result.data);
      } else if (type === 'circadian') {
        setCircadianData(result.data);
        addToHistory('circadian', result.data);
      }

      setUploadStatus(prev => ({
        ...prev,
        [type]: { loading: false, success: true, error: null }
      }));

      return result;
    } catch (error) {
      setUploadStatus(prev => ({
        ...prev,
        [type]: { loading: false, success: false, error: error.message }
      }));
      throw error;
    }
  };

  const handleFileChange = async (e, type, endpoint) => {
    const file = e.target.files[0];
    if (file) {
      try {
        await uploadFile(file, type, endpoint);
      } catch (error) {
        console.error(`${type} upload error:`, error);
      }
    }
  };

  const uploadCards = [
    {
      type: 'sleep',
      title: 'Sleep Analysis',
      description: 'Upload your EDF (European Data Format) files from sleep monitoring devices for comprehensive sleep stage classification.',
      icon: Moon,
      accept: '.edf',
      endpoint: 'analyze/sleep',
      inputRef: sleepInputRef,
      color: '#6366f1',
      hasData: !!sleepData,
      tips: ['Supports PSG EDF files', 'Sleep Cassette format compatible', 'Auto-detects sleep stages']
    },
    {
      type: 'emotion',
      title: 'Emotion Analysis',
      description: 'Upload your NPZ files containing preprocessed biometric data for stress and emotional state detection.',
      icon: Brain,
      accept: '.npz',
      endpoint: 'analyze/emotion',
      inputRef: emotionInputRef,
      color: '#ec4899',
      hasData: !!emotionData,
      tips: ['Accepts NumPy NPZ format', 'Detects Neutral/Stress states', 'CNN-LSTM based analysis']
    },
    {
      type: 'circadian',
      title: 'Circadian Rhythm',
      description: 'Upload your CSV files with timestamp and activity data to analyze your body\'s natural circadian rhythm.',
      icon: Clock,
      accept: '.csv',
      endpoint: 'analyze/circadian',
      inputRef: circadianInputRef,
      color: '#f59e0b',
      hasData: !!circadianData,
      tips: ['Requires timestamp & activity columns', 'Cosinor model fitting', 'Chronotype classification']
    }
  ];

  return (
    <div className="input-page" data-testid="input-page">
      <div className="page-header">
        <h1>Data Input</h1>
        <p>Upload your biometric data files for comprehensive health analysis</p>
      </div>

      <div className="upload-cards-grid">
        {uploadCards.map((card) => {
          const status = uploadStatus[card.type];
          const Icon = card.icon;
          
          return (
            <div 
              key={card.type}
              className={`upload-card ${status.success || card.hasData ? 'success' : ''} ${status.error ? 'error' : ''}`}
              data-testid={`${card.type}-upload-card`}
            >
              <div className="upload-card-header" style={{ borderColor: card.color }}>
                <div className="upload-icon" style={{ backgroundColor: `${card.color}20`, color: card.color }}>
                  <Icon size={28} />
                </div>
                <h3>{card.title}</h3>
              </div>

              <p className="upload-description">{card.description}</p>

              <div className="upload-tips">
                {card.tips.map((tip, i) => (
                  <span key={i} className="tip-badge">{tip}</span>
                ))}
              </div>

              <div className="upload-zone" onClick={() => card.inputRef.current?.click()}>
                <input
                  type="file"
                  ref={card.inputRef}
                  accept={card.accept}
                  onChange={(e) => handleFileChange(e, card.type, card.endpoint)}
                  style={{ display: 'none' }}
                  data-testid={`${card.type}-file-input`}
                />
                
                {status.loading ? (
                  <div className="upload-loading">
                    <Loader className="spin" size={32} />
                    <span>Analyzing...</span>
                  </div>
                ) : status.success || card.hasData ? (
                  <div className="upload-success">
                    <CheckCircle size={32} />
                    <span>Analysis Complete!</span>
                    <button className="re-upload-btn">Upload New File</button>
                  </div>
                ) : status.error ? (
                  <div className="upload-error">
                    <AlertCircle size={32} />
                    <span>{status.error}</span>
                    <button className="retry-btn">Try Again</button>
                  </div>
                ) : (
                  <div className="upload-prompt">
                    <Upload size={32} />
                    <span>Click to upload {card.accept} file</span>
                    <span className="upload-hint">or drag and drop</span>
                  </div>
                )}
              </div>

              {(status.success || card.hasData) && (
                <div className="upload-result-preview">
                  <FileText size={16} />
                  <span>Data ready for dashboard</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="input-status-bar">
        <h3>Analysis Status</h3>
        <div className="status-indicators">
          <div className={`status-item ${sleepData ? 'complete' : 'pending'}`}>
            <Moon size={16} />
            <span>Sleep: {sleepData ? 'Complete' : 'Pending'}</span>
          </div>
          <div className={`status-item ${emotionData ? 'complete' : 'pending'}`}>
            <Brain size={16} />
            <span>Emotion: {emotionData ? 'Complete' : 'Pending'}</span>
          </div>
          <div className={`status-item ${circadianData ? 'complete' : 'pending'}`}>
            <Clock size={16} />
            <span>Circadian: {circadianData ? 'Complete' : 'Pending'}</span>
          </div>
        </div>
        {(sleepData || emotionData || circadianData) && (
          <p className="status-hint">Visit the Dashboard to see your comprehensive analysis</p>
        )}
      </div>
    </div>
  );
};

export default InputPage;
