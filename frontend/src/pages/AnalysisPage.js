import React, { useMemo, useEffect, useState } from 'react';
import { useAuth, useAnalysis } from '../App';
// Import user context or profile data if available

import { useNavigate } from 'react-router-dom';
import './AnalysisPage.css';
import { 
  Lightbulb, Moon, Brain, Clock, TrendingUp, AlertTriangle, 
  CheckCircle, Target, Zap, Coffee, Bed, Activity, Heart, RefreshCw,
  Sun, Sunrise, Sunset, Droplets, Wind, ThermometerSun, Eye, Timer,
  Utensils, Dumbbell, Smartphone, Wine, Pill, BookOpen, Music,
  AlertCircle, Info, Star, Award, ArrowRight, ChevronDown, ChevronUp
} from 'lucide-react';

const AnalysisPage = () => {
  const navigate = useNavigate();
  const { token, BACKEND_URL, user } = useAuth();
  const { sleepData, emotionData, circadianData, setSleepData, setEmotionData, setCircadianData, setFusionData } = useAnalysis();
  const [loading, setLoading] = useState(true);
  const [expandedRecs, setExpandedRecs] = useState({});
  const [userPreferences, setUserPreferences] = useState({
    wakeTime: '07:00',
    bedtime: '23:00',
    exerciseFrequency: '3-4 times a week',
    stressLevel: 'moderate',
    // Add more preferences as needed
  });
  
  // Get time-based greeting
  const getTimeBasedGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };
  
  // Get user's first name or default to a generic greeting
  const userName = user?.name?.split(' ')[0] || 'there';
  const greeting = `${getTimeBasedGreeting()}${userName === 'there' ? '' : ', ' + userName}`;

  useEffect(() => {
    const fetchData = async () => {
      if (!token) return;
      setLoading(true);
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
        console.error('Failed to fetch data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  const hasAnyData = sleepData || emotionData || circadianData;

  // Toggle recommendation expansion with animation
  const toggleRec = (id) => {
    setExpandedRecs(prev => ({
      ...prev,
      [id]: !prev[id],
      // Close other recommendations when opening a new one
      ...(Object.keys(prev).reduce((acc, key) => {
        if (key !== id) acc[key] = false;
        return acc;
      }, {}))
    }));
  };
  
  // Get personalized sleep tip based on sleep data
  const getPersonalizedSleepTip = () => {
    if (!sleepData?.main_sleep_metrics) return null;
    
    const { total_sleep_minutes, sleep_onset_latency_minutes } = sleepData.main_sleep_metrics;
    const sleepHours = total_sleep_minutes / 60;
    
    if (sleepHours < 6) {
      return {
        title: 'Prioritize More Sleep',
        tip: `Based on your recent sleep of ${sleepHours.toFixed(1)} hours, try going to bed ${(7 - sleepHours).toFixed(1)} hours before your usual wake-up time.`,
        icon: Bed,
        priority: 'high'
      };
    } else if (sleep_onset_latency_minutes > 20) {
      return {
        title: 'Improve Sleep Onset',
        tip: `It took you ${sleep_onset_latency_minutes} minutes to fall asleep. Consider a relaxing pre-sleep routine.`,
        icon: Moon,
        priority: 'medium'
      };
    }
    return null;
  };
  
  const personalSleepTip = getPersonalizedSleepTip();

  // Generate comprehensive insights
  const insights = useMemo(() => {
    const result = [];
    
    if (sleepData?.main_sleep_metrics) {
      const m = sleepData.main_sleep_metrics;
      const scores = m.scores || {};
      
      // Sleep Efficiency Analysis
      if (m['sleep_efficiency_%'] >= 90) {
        result.push({
          type: 'excellent', category: 'sleep', icon: CheckCircle,
          title: 'Outstanding Sleep Efficiency',
          description: `Your sleep efficiency of ${m['sleep_efficiency_%']?.toFixed(1)}% is exceptional. You're spending almost all your time in bed actually sleeping, which indicates excellent sleep health and minimal sleep disturbances.`,
          metric: m['sleep_efficiency_%']?.toFixed(1) + '%',
          benchmark: '> 85% is excellent'
        });
      } else if (m['sleep_efficiency_%'] >= 85) {
        result.push({
          type: 'positive', category: 'sleep', icon: CheckCircle,
          title: 'Good Sleep Efficiency',
          description: `Your sleep efficiency of ${m['sleep_efficiency_%']?.toFixed(1)}% is in the healthy range. This means you're efficiently using your time in bed for sleep.`,
          metric: m['sleep_efficiency_%']?.toFixed(1) + '%',
          benchmark: '85-90% is good'
        });
      } else if (m['sleep_efficiency_%'] < 75) {
        result.push({
          type: 'warning', category: 'sleep', icon: AlertTriangle,
          title: 'Low Sleep Efficiency Detected',
          description: `Your sleep efficiency is ${m['sleep_efficiency_%']?.toFixed(1)}%, which is below optimal. This could indicate difficulty falling asleep, frequent awakenings, or spending too much time in bed while awake.`,
          metric: m['sleep_efficiency_%']?.toFixed(1) + '%',
          benchmark: 'Target: > 85%'
        });
      }

      // Deep Sleep Analysis (N3)
      const deepSleep = m.stage_percentages?.N3 || 0;
      if (deepSleep >= 25) {
        result.push({
          type: 'excellent', category: 'sleep', icon: Zap,
          title: 'Excellent Deep Sleep',
          description: `${deepSleep.toFixed(1)}% of your sleep is deep sleep (N3 stage). This is crucial for physical restoration, immune function, and memory consolidation. Your body is getting optimal restorative sleep.`,
          metric: deepSleep.toFixed(1) + '%',
          benchmark: '> 20% is excellent'
        });
      } else if (deepSleep >= 15) {
        result.push({
          type: 'positive', category: 'sleep', icon: Moon,
          title: 'Adequate Deep Sleep',
          description: `You achieved ${deepSleep.toFixed(1)}% deep sleep. This is within normal range, providing reasonable physical recovery.`,
          metric: deepSleep.toFixed(1) + '%',
          benchmark: '15-25% is normal'
        });
      } else {
        result.push({
          type: 'warning', category: 'sleep', icon: AlertTriangle,
          title: 'Insufficient Deep Sleep',
          description: `Only ${deepSleep.toFixed(1)}% deep sleep detected. This may affect physical recovery, immune function, and next-day energy levels. Deep sleep typically decreases with age but should ideally be 15-25%.`,
          metric: deepSleep.toFixed(1) + '%',
          benchmark: 'Target: 15-25%'
        });
      }

      // REM Analysis
      const remSleep = m.stage_percentages?.REM || 0;
      if (remSleep >= 20 && remSleep <= 25) {
        result.push({
          type: 'excellent', category: 'sleep', icon: Brain,
          title: 'Optimal REM Sleep',
          description: `Your REM sleep of ${remSleep.toFixed(1)}% is in the ideal range. REM sleep is essential for emotional processing, memory consolidation, and cognitive function. Your brain is getting excellent restoration.`,
          metric: remSleep.toFixed(1) + '%',
          benchmark: '20-25% is optimal'
        });
      } else if (remSleep >= 15) {
        result.push({
          type: 'positive', category: 'sleep', icon: Brain,
          title: 'Good REM Sleep',
          description: `REM sleep at ${remSleep.toFixed(1)}% supports memory and emotional health. Consider maintaining consistent sleep schedules to optimize REM periods.`,
          metric: remSleep.toFixed(1) + '%',
          benchmark: '15-25% is good'
        });
      } else {
        result.push({
          type: 'warning', category: 'sleep', icon: AlertCircle,
          title: 'Low REM Sleep',
          description: `REM sleep at ${remSleep.toFixed(1)}% is below optimal. This could affect memory, learning, and emotional regulation. Alcohol, medications, and sleep disorders can suppress REM.`,
          metric: remSleep.toFixed(1) + '%',
          benchmark: 'Target: 20-25%'
        });
      }

      // Sleep Continuity
      if (m.fragmentation_index < 0.1) {
        result.push({
          type: 'excellent', category: 'sleep', icon: Activity,
          title: 'Excellent Sleep Continuity',
          description: `Your sleep fragmentation index of ${(m.fragmentation_index * 100).toFixed(1)}% indicates very consolidated sleep with minimal disruptions. This promotes better sleep quality and daytime alertness.`,
          metric: (m.fragmentation_index * 100).toFixed(1) + '%',
          benchmark: '< 10% is excellent'
        });
      } else if (m.fragmentation_index > 0.2) {
        result.push({
          type: 'warning', category: 'sleep', icon: AlertTriangle,
          title: 'Fragmented Sleep Pattern',
          description: `Your sleep shows ${m.transitions} stage transitions with a fragmentation index of ${(m.fragmentation_index * 100).toFixed(1)}%. This could indicate sleep disorders, environmental disturbances, or health conditions affecting sleep continuity.`,
          metric: m.transitions + ' transitions',
          benchmark: 'Lower is better'
        });
      }

      // Sleep Duration
      const sleepHours = m.total_sleep_minutes / 60;
      if (sleepHours >= 7 && sleepHours <= 9) {
        result.push({
          type: 'positive', category: 'sleep', icon: Timer,
          title: 'Optimal Sleep Duration',
          description: `You slept ${sleepHours.toFixed(1)} hours, which is within the recommended 7-9 hour range for adults. This duration supports cognitive function, physical health, and emotional well-being.`,
          metric: sleepHours.toFixed(1) + ' hrs',
          benchmark: '7-9 hours recommended'
        });
      } else if (sleepHours < 6) {
        result.push({
          type: 'critical', category: 'sleep', icon: AlertTriangle,
          title: 'Insufficient Sleep Duration',
          description: `Only ${sleepHours.toFixed(1)} hours of sleep detected. Chronic sleep deprivation is associated with increased health risks including cardiovascular disease, obesity, and cognitive impairment.`,
          metric: sleepHours.toFixed(1) + ' hrs',
          benchmark: 'Minimum 7 hours'
        });
      }

      // Sleep Onset Latency
      if (m.sleep_onset_latency_minutes <= 15) {
        result.push({
          type: 'positive', category: 'sleep', icon: Bed,
          title: 'Quick Sleep Onset',
          description: `You fell asleep in ${m.sleep_onset_latency_minutes?.toFixed(0)} minutes. This indicates good sleep drive and proper sleep-wake regulation.`,
          metric: m.sleep_onset_latency_minutes?.toFixed(0) + ' min',
          benchmark: '< 20 min is healthy'
        });
      } else if (m.sleep_onset_latency_minutes > 30) {
        result.push({
          type: 'warning', category: 'sleep', icon: AlertCircle,
          title: 'Delayed Sleep Onset',
          description: `It took ${m.sleep_onset_latency_minutes?.toFixed(0)} minutes to fall asleep. This could indicate hyperarousal, anxiety, or poor sleep habits. Consider relaxation techniques before bed.`,
          metric: m.sleep_onset_latency_minutes?.toFixed(0) + ' min',
          benchmark: 'Target: < 20 min'
        });
      }
    }

    // Emotion insights
    if (emotionData?.summary) {
      const s = emotionData.summary;
      if (s.dominant_emotion === 'Neutral' && s.stress_ratio < 0.2) {
        result.push({
          type: 'excellent', category: 'emotion', icon: Heart,
          title: 'Excellent Emotional Balance',
          description: `Your biometric data shows predominantly neutral emotional states (${((1 - s.stress_ratio) * 100).toFixed(1)}% calm). This indicates good stress management and emotional regulation.`,
          metric: 'Neutral dominant',
          benchmark: 'Stress ratio < 20%'
        });
      } else if (s.stress_ratio > 0.5) {
        result.push({
          type: 'critical', category: 'emotion', icon: AlertTriangle,
          title: 'Elevated Stress Detected',
          description: `${(s.stress_ratio * 100).toFixed(1)}% of analyzed samples show stress patterns. Chronic stress can significantly impact sleep quality, immune function, and overall health. Intervention recommended.`,
          metric: (s.stress_ratio * 100).toFixed(1) + '% stress',
          benchmark: 'Target: < 30%'
        });
      } else if (s.stress_ratio > 0.3) {
        result.push({
          type: 'warning', category: 'emotion', icon: Brain,
          title: 'Moderate Stress Levels',
          description: `Stress detected in ${(s.stress_ratio * 100).toFixed(1)}% of samples. Consider implementing stress management techniques to improve both emotional and sleep health.`,
          metric: (s.stress_ratio * 100).toFixed(1) + '% stress',
          benchmark: 'Target: < 30%'
        });
      }
    }

    // Circadian insights
    if (circadianData) {
      result.push({
        type: 'info', category: 'circadian', icon: Sun,
        title: `${circadianData.chronotype} Chronotype Profile`,
        description: circadianData.chronotype === 'Morning' 
          ? 'Your circadian rhythm peaks early. You naturally perform best in morning hours and should schedule important tasks accordingly. Avoid late nights when possible.'
          : circadianData.chronotype === 'Evening'
          ? 'Your circadian rhythm peaks later in the day. You naturally perform best in afternoon/evening. Consider adjusting work schedules if possible, and use light therapy to help with early mornings.'
          : 'Your balanced circadian rhythm gives you flexibility. You can adapt to various schedules but should maintain consistency for optimal health.',
        metric: circadianData.chronotype,
        benchmark: 'Individual variation'
      });

      if (circadianData.amplitude > 30) {
        result.push({
          type: 'positive', category: 'circadian', icon: Activity,
          title: 'Strong Circadian Rhythm',
          description: `Your circadian amplitude of ${circadianData.amplitude?.toFixed(1)} indicates a robust day-night activity pattern. Strong rhythms are associated with better sleep, metabolism, and overall health.`,
          metric: circadianData.amplitude?.toFixed(1),
          benchmark: '> 25 is strong'
        });
      } else if (circadianData.amplitude < 15) {
        result.push({
          type: 'warning', category: 'circadian', icon: AlertCircle,
          title: 'Weak Circadian Signal',
          description: `Your circadian amplitude is ${circadianData.amplitude?.toFixed(1)}, which is relatively weak. Consider increasing daytime light exposure and activity, while reducing evening light to strengthen your rhythm.`,
          metric: circadianData.amplitude?.toFixed(1),
          benchmark: 'Target: > 20'
        });
      }
    }

    return result;
  }, [sleepData, emotionData, circadianData]);

  // Generate heavily personalized recommendations
  const recommendations = useMemo(() => {
    const recs = [];
    let recId = 0;

    if (sleepData?.main_sleep_metrics) {
      const m = sleepData.main_sleep_metrics;

      // Sleep onset recommendations
      if (m.sleep_onset_latency_minutes > 20) {
        recs.push({
          id: recId++,
          priority: 'high',
          category: 'sleep-onset',
          icon: Bed,
          title: 'Reduce Time to Fall Asleep',
          summary: `Your ${m.sleep_onset_latency_minutes?.toFixed(0)}-minute sleep onset is above optimal. Here's a personalized wind-down protocol.`,
          timing: 'Start 90 minutes before bed',
          actions: [
            { icon: Smartphone, text: 'Enable "Night Shift" or blue light filter on all devices by 8 PM', importance: 'critical' },
            { icon: ThermometerSun, text: 'Lower bedroom temperature to 65-68°F (18-20°C) - cool environments promote sleep onset', importance: 'high' },
            { icon: Coffee, text: `Avoid caffeine after 2 PM (it has a 6-hour half-life affecting your ${m.sleep_onset_latency_minutes?.toFixed(0)}-min onset)`, importance: 'critical' },
            { icon: BookOpen, text: 'Replace screen time with reading physical books 30 minutes before bed', importance: 'medium' },
            { icon: Wind, text: 'Practice 4-7-8 breathing: Inhale 4s, hold 7s, exhale 8s. Repeat 4 cycles.', importance: 'high' },
            { icon: Music, text: 'Use white noise or sleep sounds to mask environmental disturbances', importance: 'medium' }
          ],
          science: 'Sleep onset latency > 30 minutes may indicate conditioned arousal or circadian misalignment. The wind-down routine helps transition your nervous system from sympathetic to parasympathetic dominance.'
        });
      }

      // Deep sleep recommendations
      if ((m.stage_percentages?.N3 || 0) < 20) {
        recs.push({
          id: recId++,
          priority: 'high',
          category: 'deep-sleep',
          icon: Zap,
          title: 'Increase Deep Sleep (N3 Stage)',
          summary: `Your deep sleep is ${m.stage_percentages?.N3?.toFixed(1)}%. Target is 20-25% for optimal recovery.`,
          timing: 'Implement throughout the day',
          actions: [
            { icon: Dumbbell, text: 'Exercise vigorously for 30+ minutes, but finish 4+ hours before bed', importance: 'critical' },
            { icon: Wine, text: 'Avoid alcohol within 3 hours of bedtime - it suppresses deep sleep by up to 20%', importance: 'critical' },
            { icon: Utensils, text: 'Avoid heavy meals 3 hours before bed - digestion competes with deep sleep', importance: 'high' },
            { icon: Droplets, text: 'Take a warm bath/shower 90 minutes before bed - the cooling effect promotes deep sleep', importance: 'high' },
            { icon: Pill, text: 'Consider magnesium glycinate (300-400mg) - supports GABA and deep sleep', importance: 'medium' },
            { icon: Timer, text: 'Maintain consistent sleep schedule - deep sleep is most abundant in first half of night', importance: 'critical' }
          ],
          science: 'Deep sleep (N3) is when growth hormone is released, tissues repair, and memories consolidate. It typically constitutes 15-25% of adult sleep but decreases with age and lifestyle factors.'
        });
      }

      // WASO recommendations
      if (m.waso_minutes > 30) {
        recs.push({
          id: recId++,
          priority: 'high',
          category: 'sleep-maintenance',
          icon: Eye,
          title: 'Reduce Nighttime Awakenings',
          summary: `You spent ${m.waso_minutes?.toFixed(0)} minutes awake after initially falling asleep. Target is < 30 minutes.`,
          timing: 'Evening and during the night',
          actions: [
            { icon: Droplets, text: 'Limit fluids 2 hours before bed to reduce bathroom trips', importance: 'high' },
            { icon: Eye, text: 'Use blackout curtains - even dim light can trigger awakenings', importance: 'high' },
            { icon: ThermometerSun, text: 'Maintain bedroom temperature at 65-68°F throughout the night', importance: 'medium' },
            { icon: Bed, text: 'If awake > 20 minutes, leave bed and do quiet activity until sleepy', importance: 'high' },
            { icon: Clock, text: 'Avoid clock-watching - turn clocks away from view', importance: 'medium' },
            { icon: Music, text: 'Use continuous white noise to mask sounds that may wake you', importance: 'medium' }
          ],
          science: 'Wake After Sleep Onset (WASO) > 30 minutes indicates sleep maintenance insomnia. This can be caused by sleep disorders, medications, environmental factors, or underlying health conditions.'
        });
      }

      // Fragmentation recommendations
      if (m.fragmentation_index > 0.15) {
        recs.push({
          id: recId++,
          priority: 'medium',
          category: 'continuity',
          icon: Activity,
          title: 'Improve Sleep Continuity',
          summary: `${m.transitions} stage transitions detected. Reducing fragmentation will improve sleep quality.`,
          timing: 'Ongoing sleep hygiene',
          actions: [
            { icon: Bed, text: 'Use your bed only for sleep - no TV, phone, or work in bed', importance: 'critical' },
            { icon: Timer, text: 'Keep consistent wake time even on weekends (within 1 hour)', importance: 'high' },
            { icon: Coffee, text: 'Limit caffeine to morning only - afternoon caffeine fragments sleep', importance: 'high' },
            { icon: Wind, text: 'Practice relaxation techniques if you wake - don\'t engage with anxious thoughts', importance: 'medium' },
            { icon: AlertCircle, text: 'Consider sleep apnea screening if fragmentation persists', importance: 'high' }
          ],
          science: 'Sleep fragmentation reduces the restorative value of sleep. Even if total sleep time is adequate, fragmented sleep leads to daytime fatigue, cognitive impairment, and health consequences similar to sleep deprivation.'
        });
      }

      // Sleep duration recommendations
      const sleepHours = m.total_sleep_minutes / 60;
      if (sleepHours < 7) {
        recs.push({
          id: recId++,
          priority: 'critical',
          category: 'duration',
          icon: Timer,
          title: 'Increase Total Sleep Time',
          summary: `Only ${sleepHours.toFixed(1)} hours of sleep. Adults need 7-9 hours for optimal health.`,
          timing: 'Adjust sleep schedule',
          actions: [
            { icon: Timer, text: `Go to bed ${Math.round((7 - sleepHours) * 60)} minutes earlier tonight`, importance: 'critical' },
            { icon: Sunrise, text: 'Set a non-negotiable "sleep window" - protect these hours', importance: 'critical' },
            { icon: Smartphone, text: 'Set a bedtime alarm 1 hour before target sleep time', importance: 'high' },
            { icon: BookOpen, text: 'Create a "shutdown ritual" to signal end of productive day', importance: 'medium' },
            { icon: Target, text: 'Gradually shift bedtime 15 minutes earlier every 3 days', importance: 'high' }
          ],
          science: 'Chronic sleep restriction (< 7 hours) is associated with 12% increased mortality risk, impaired immune function, weight gain, and cognitive decline. Even small increases in sleep duration provide significant benefits.'
        });
      }
    }

    // Stress management recommendations
    if (emotionData?.summary?.stress_ratio > 0.3) {
      recs.push({
        id: recId++,
        priority: emotionData.summary.stress_ratio > 0.5 ? 'critical' : 'high',
        category: 'stress',
        icon: Heart,
        title: 'Stress Management Protocol',
        summary: `${(emotionData.summary.stress_ratio * 100).toFixed(1)}% stress detected. Implementing stress reduction will improve both emotional and sleep health.`,
        timing: 'Daily practice recommended',
        actions: [
          { icon: Wind, text: 'Practice 10 minutes of diaphragmatic breathing morning and evening', importance: 'critical' },
          { icon: Dumbbell, text: 'Engage in 30+ minutes moderate exercise - most effective stress reducer', importance: 'critical' },
          { icon: BookOpen, text: 'Journal for 10 minutes before bed - "brain dump" worries onto paper', importance: 'high' },
          { icon: Music, text: 'Use guided meditation apps (Calm, Headspace) for 10 min daily', importance: 'high' },
          { icon: Sun, text: 'Get 30 minutes of morning sunlight - regulates cortisol rhythm', importance: 'high' },
          { icon: Heart, text: 'Practice "worry time" - schedule 15 min daily for worrying, then stop', importance: 'medium' }
        ],
        science: 'Chronic stress elevates cortisol, which suppresses melatonin production, fragments sleep, and reduces deep sleep. Breaking the stress-sleep cycle requires addressing both simultaneously.'
      });
    }

    // Circadian recommendations
    if (circadianData) {
      if (circadianData.chronotype === 'Evening') {
        recs.push({
          id: recId++,
          priority: 'medium',
          category: 'circadian',
          icon: Sunset,
          title: 'Evening Chronotype Optimization',
          summary: 'Your natural rhythm favors later hours. Here\'s how to work with your biology while meeting social demands.',
          timing: 'Daily routine adjustments',
          actions: [
            { icon: Sun, text: 'Get bright light exposure immediately upon waking - advances your rhythm', importance: 'critical' },
            { icon: Coffee, text: 'Use strategic morning caffeine to enhance alertness during non-peak hours', importance: 'high' },
            { icon: Dumbbell, text: 'Schedule exercise in afternoon/evening when your body is most ready', importance: 'medium' },
            { icon: Smartphone, text: 'Use blue light blocking glasses after 8 PM to protect melatonin', importance: 'high' },
            { icon: Target, text: 'Schedule creative/complex work for your peak hours (late afternoon/evening)', importance: 'high' },
            { icon: Timer, text: 'If early morning required, shift bedtime earlier gradually (15 min/3 days)', importance: 'high' }
          ],
          science: 'Evening chronotypes ("night owls") have delayed circadian phases, often due to genetic variants in clock genes. Fighting your chronotype leads to "social jet lag" and health consequences.'
        });
      } else if (circadianData.chronotype === 'Morning') {
        recs.push({
          id: recId++,
          priority: 'low',
          category: 'circadian',
          icon: Sunrise,
          title: 'Morning Chronotype Maintenance',
          summary: 'Your early-bird rhythm is well-suited to traditional schedules. Maintain these advantages.',
          timing: 'Protect your natural rhythm',
          actions: [
            { icon: Sun, text: 'Maximize morning light exposure to reinforce your early rhythm', importance: 'high' },
            { icon: Target, text: 'Schedule most important tasks for 9 AM - 12 PM peak performance window', importance: 'high' },
            { icon: Coffee, text: 'Avoid caffeine after 12 PM - your early rhythm makes you more sensitive', importance: 'high' },
            { icon: Sunset, text: 'Dim lights and avoid screens after 8 PM to protect early sleep onset', importance: 'medium' },
            { icon: Timer, text: 'Maintain weekend sleep schedule within 30 minutes of weekday schedule', importance: 'high' }
          ],
          science: 'Morning chronotypes have advanced circadian phases and typically enjoy better sleep quality when aligned with their rhythm. Protecting this alignment is key to maintaining your advantage.'
        });
      }

      if (circadianData.amplitude < 20) {
        recs.push({
          id: recId++,
          priority: 'high',
          category: 'circadian-strength',
          icon: Sun,
          title: 'Strengthen Circadian Rhythm',
          summary: `Your circadian amplitude of ${circadianData.amplitude?.toFixed(1)} is below optimal. Stronger rhythms improve sleep, metabolism, and health.`,
          timing: 'Daily light and activity management',
          actions: [
            { icon: Sun, text: 'Get 30+ minutes of bright outdoor light before 10 AM', importance: 'critical' },
            { icon: Dumbbell, text: 'Exercise at a consistent time daily - entrains circadian rhythm', importance: 'high' },
            { icon: Utensils, text: 'Eat meals at consistent times - food is a circadian signal', importance: 'high' },
            { icon: Smartphone, text: 'Eliminate blue light 2 hours before bed - dim all room lights', importance: 'critical' },
            { icon: ThermometerSun, text: 'Keep bedroom cool at night, allow temperature rise in morning', importance: 'medium' }
          ],
          science: 'Circadian amplitude reflects the strength of your internal clock. Modern indoor lifestyles weaken circadian signals. Stronger rhythms are associated with better sleep, mood, metabolism, and longevity.'
        });
      }
    }

    // Sort by priority
    const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
    return recs.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  }, [sleepData, emotionData, circadianData]);

  // Health risk assessment
  const riskAssessment = useMemo(() => {
    const risks = [];
    
    if (sleepData?.main_sleep_metrics) {
      const m = sleepData.main_sleep_metrics;
      const sleepHours = m.total_sleep_minutes / 60;
      
      if (sleepHours < 6) {
        risks.push({ level: 'high', text: 'Severe sleep deprivation increases cardiovascular disease risk by 48%', category: 'duration' });
      }
      if (m['sleep_efficiency_%'] < 70) {
        risks.push({ level: 'medium', text: 'Low sleep efficiency associated with increased depression risk', category: 'efficiency' });
      }
      if ((m.stage_percentages?.N3 || 0) < 10) {
        risks.push({ level: 'high', text: 'Very low deep sleep impairs immune function and tissue repair', category: 'deep-sleep' });
      }
      if (m.fragmentation_index > 0.3) {
        risks.push({ level: 'medium', text: 'High fragmentation may indicate underlying sleep disorder - consider evaluation', category: 'fragmentation' });
      }
    }
    
    if (emotionData?.summary?.stress_ratio > 0.6) {
      risks.push({ level: 'high', text: 'Chronic high stress significantly increases health risks across all systems', category: 'stress' });
    }
    
    return risks;
  }, [sleepData, emotionData]);

  if (loading && !hasAnyData) {
    return (
      <div className="analysis-page" data-testid="analysis-page">
        <div className="page-header"><h1>Analysis & Insights</h1></div>
        <div className="no-data-message">
          <RefreshCw size={48} className="spin" style={{ color: '#d4a254' }} />
          <h2>Loading Analysis...</h2>
        </div>
      </div>
    );
  }

  // Get day of the week for more contextual recommendations
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const today = days[new Date().getDay()];

  if (!hasAnyData) {
    return (
      <div className="analysis-page" data-testid="analysis-page">
        <div className="page-header">
          <h1>Welcome Back, {userName}</h1>
          <p className="subtitle">Let's get started with your wellness journey</p>
        </div>
        <div className="no-data-message">
          <AlertTriangle size={48} />
          <h2>No Data Available</h2>
          <p>We don't have any data to analyze yet. Upload your sleep and wellness data to get started.</p>
          <button 
            className="primary-btn" 
            onClick={() => navigate('/app/input')}
            style={{ marginTop: '1rem' }}
          >
            Upload Your Data
          </button>
        </div>
      </div>
    );
  }


  const dominantEmotion = (
    emotionData?.dominant_emotion || 
    emotionSummary.dominant_emotion || 
    'Neutral'
  ).toString();
  const dominantEmotionConfidence = (
    emotionData?.dominant_confidence || 
    emotionSummary.dominant_confidence || 
    0
  ).toString();

  return (
    <div className="analysis-page detailed" data-testid="analysis-page">
      <div className="analysis-header">
        <div>
          <h1>{greeting} <span className="wave">👋</span></h1>
          <p className="subtitle">Here's your {today} wellness analysis</p>
          {personalSleepTip && (
            <div className={`personal-tip ${personalSleepTip.priority}`}>
              <div className="tip-icon">💡</div>
              <div>
                <h4>{personalSleepTip.title}</h4>
                <p>{personalSleepTip.tip}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Health Risk Alert */}
      {riskAssessment.length > 0 && (
        <div className="risk-alert-section">
          <h2><AlertTriangle size={20} /> Health Risk Indicators</h2>
          <div className="risk-cards">
            {riskAssessment.map((risk, i) => (
              <div key={i} className={`risk-card ${risk.level}`}>
                <AlertCircle size={18} />
                <span>{risk.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Insights */}
      <section className="insights-section">
        <h2><Lightbulb size={20} /> Key Insights ({insights.length})</h2>
        <div className="insights-grid detailed">
          {insights.map((insight, i) => {
            const Icon = insight.icon;
            return (
              <div key={i} className={`insight-card ${insight.type}`}>
                <div className="insight-badge">
                  <Icon size={20} />
                  <span className="category">{insight.category}</span>
                </div>
                <h3>{insight.title}</h3>
                <p>{insight.description}</p>
                <div className="insight-metrics">
                  <div className="metric"><span className="label">Your Value:</span><span className="value">{insight.metric}</span></div>
                  <div className="benchmark"><Info size={12} /> {insight.benchmark}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Personalized Recommendations */}
      <section className="recommendations-section">
        <h2><Target size={20} /> Personalized Action Plan ({recommendations.length} Recommendations)</h2>
        <div className="recommendations-list detailed">
          {recommendations.map((rec) => {
            const Icon = rec.icon;
            const isExpanded = expandedRecs[rec.id];
            return (
              <div key={rec.id} className={`recommendation-card ${rec.priority} ${isExpanded ? 'expanded' : ''}`}>
                <div className="rec-main" onClick={() => toggleRec(rec.id)}>
                  <div className="rec-header">
                    <div className="rec-icon"><Icon size={24} /></div>
                    <div className="rec-title-area">
                      <span className={`priority-badge ${rec.priority}`}>{rec.priority.toUpperCase()}</span>
                      <h3>{rec.title}</h3>
                      <p className="rec-summary">{rec.summary}</p>
                    </div>
                    <div className="expand-icon">
                      {isExpanded ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                    </div>
                  </div>
                </div>
                
                {isExpanded && (
                  <div className="rec-details">
                    <div className="timing-badge"><Timer size={14} /> {rec.timing}</div>
                    <ul className="action-list">
                      {rec.actions.map((action, i) => {
                        const ActionIcon = action.icon;
                        return (
                          <li key={i} className={`action-item ${action.importance}`}>
                            <ActionIcon size={16} />
                            <span>{action.text}</span>
                            <span className={`importance-badge ${action.importance}`}>{action.importance}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="science-note">
                      <BookOpen size={14} />
                      <p><strong>The Science:</strong> {rec.science}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Summary */}
      <section className="summary-section">
        <h2><TrendingUp size={20} /> Health Summary</h2>
        <div className="summary-grid">
          {sleepData && (
            <div className="summary-card sleep">
              <Moon size={36} />
              <h3>Sleep Health</h3>
              <div className="summary-score">{sleepData.main_sleep_metrics?.scores?.overall_score?.toFixed(0)}/100</div>
              <div className="summary-details">
                <span>Efficiency: {sleepData.main_sleep_metrics?.['sleep_efficiency_%']?.toFixed(1)}%</span>
                <span>Deep: {sleepData.main_sleep_metrics?.stage_percentages?.N3?.toFixed(1)}%</span>
                <span>REM: {sleepData.main_sleep_metrics?.stage_percentages?.REM?.toFixed(1)}%</span>
              </div>
            </div>
          )}
          {emotionData && (
            <div className="summary-card emotion">
              <Brain size={36} />
              <h3>Emotional State</h3>
              <div className={`summary-status ${dominantEmotion.toLowerCase()}`}>
                {dominantEmotion}
              </div>
              <div className="summary-details">
                <span>Confidence: {dominantEmotionConfidence}%</span>
              </div>
            </div>
          )}
          {circadianData && (
            <div className="summary-card circadian">
              <Sun size={36} />
              <h3>Circadian Health</h3>
              <div className="summary-chronotype">{circadianData.chronotype}</div>
              <div className="summary-details">
                <span>Amplitude: {circadianData.amplitude?.toFixed(1)}</span>
                <span>Mesor: {circadianData.mesor?.toFixed(1)}</span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default AnalysisPage;
