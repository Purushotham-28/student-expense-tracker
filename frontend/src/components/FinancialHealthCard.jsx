import React, { useState, useEffect, useCallback, useRef } from 'react';
import { planningService } from '../api';
import './FinancialHealthCard.css';

const formatMonthLabel = (mKey) => {
  if (!mKey) return '';
  if (mKey === 'all' || mKey.endsWith('-all')) {
    const yearStr = mKey.includes('-') ? mKey.split('-')[0] : '';
    return yearStr ? `All Months (${yearStr})` : 'All Months (Overall)';
  }
  const [yearStr, monthStr] = mKey.split('-');
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const mIndex = parseInt(monthStr, 10) - 1;
  return `${monthNames[mIndex] || monthStr} ${yearStr}`;
};

const parseMonthKeyToParams = (mKey) => {
  if (!mKey) return {};
  if (mKey === 'all') return { month: 'all' };
  if (mKey.endsWith('-all')) {
    return { month: 'all', year: parseInt(mKey.split('-')[0], 10) };
  }
  const [y, m] = mKey.split('-');
  return {
    month: parseInt(m, 10),
    year: parseInt(y, 10),
  };
};

export default function FinancialHealthCard({
  selectedMonthKey,
  availableMonths = [],
  onSelectMonth,
  refreshKey = 0,
}) {
  const today = new Date();
  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [localMonthKey, setLocalMonthKey] = useState(currentMonthKey);
  const activeMonthKey = selectedMonthKey || localMonthKey;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState(null);
  const latestRequestId = useRef(0);

  const fetchScore = useCallback(async (mKey) => {
    const reqId = ++latestRequestId.current;
    try {
      setError(null);
      setIsUpdating(true);
      const params = parseMonthKeyToParams(mKey);
      const res = await planningService.getHealthScore(params);
      if (reqId === latestRequestId.current) {
        setData(res);
      }
    } catch (err) {
      console.error('Error fetching financial health score:', err);
      if (reqId === latestRequestId.current) {
        setError('Could not calculate financial health score.');
      }
    } finally {
      if (reqId === latestRequestId.current) {
        setLoading(false);
        setIsUpdating(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchScore(activeMonthKey);
  }, [activeMonthKey, refreshKey, fetchScore]);

  const handleMonthChange = (newKey) => {
    if (!newKey || newKey === activeMonthKey) return;
    if (onSelectMonth) {
      onSelectMonth(newKey);
    } else {
      setLocalMonthKey(newKey);
    }
  };

  if (loading && !data) {
    return (
      <div className="health-card glass-panel animate-fade-in" id="health-score-loading">
        <div className="health-loading-inner">
          <div className="spinner"></div>
          <p>Analyzing monthly savings, budget adherence & volatility...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="health-card glass-panel" id="health-score-error">
        <div className="health-error-inner">
          <p>{error || 'Score unavailable'}</p>
          <button type="button" onClick={() => fetchScore(activeMonthKey)} className="btn-secondary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const {
    total_score = 0,
    grade = '—',
    status = 'No Data',
    summary = '',
    components = {},
    tips = [],
    has_data = true,
    month_label,
    is_current_month,
    is_all_months,
  } = data;

  const savings = components.savings_rate || {};
  const budget = components.budget_adherence || {};
  const volatility = components.spending_volatility || {};

  // Determine theme color based on score / data availability
  let scoreColor = '#10b981'; // Green
  let scoreBg = 'rgba(16, 185, 129, 0.15)';
  if (!has_data) {
    scoreColor = '#94a3b8'; // Muted slate for empty months
    scoreBg = 'rgba(148, 163, 184, 0.14)';
  } else if (total_score < 50) {
    scoreColor = '#ef4444'; // Red
    scoreBg = 'rgba(239, 68, 68, 0.15)';
  } else if (total_score < 70) {
    scoreColor = '#f59e0b'; // Amber
    scoreBg = 'rgba(245, 158, 11, 0.15)';
  } else if (total_score < 85) {
    scoreColor = '#6366f1'; // Indigo
    scoreBg = 'rgba(99, 102, 241, 0.15)';
  }

  // Gauge calculation (circumference for radius 54)
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = has_data
    ? circumference - (Math.min(100, Math.max(0, total_score)) / 100) * circumference
    : circumference;

  const monthOptionsList = availableMonths.length > 0 ? availableMonths : [currentMonthKey];
  const monthsByYear = monthOptionsList.reduce((acc, mKey) => {
    if (mKey.includes('-') && !mKey.endsWith('-all')) {
      const [yr] = mKey.split('-');
      if (!acc[yr]) acc[yr] = [];
      acc[yr].push(mKey);
    }
    return acc;
  }, {});

  const diagnosticLabel = month_label || formatMonthLabel(activeMonthKey);
  const diagnosticScope = is_all_months
    ? 'Aggregate Diagnostic'
    : is_current_month
    ? 'Month-To-Date Diagnostic'
    : 'Monthly Diagnostic';

  return (
    <div
      className={`health-card glass-panel animate-fade-in ${isUpdating ? 'health-card-updating' : ''}`}
      id="financial-health-card"
    >
      <div className="health-card-header">
        <div className="header-title-wrap">
          <div className="header-badge-chip">
            <span className="pulse-dot" style={{ background: scoreColor }}></span>
            {diagnosticLabel} • {diagnosticScope}
          </div>
          <h3 className="health-card-title">Financial Health Score</h3>
        </div>
        <div className="health-header-actions">
          <select
            id="select-health-month"
            className="health-month-select"
            value={activeMonthKey}
            onChange={(e) => handleMonthChange(e.target.value)}
            disabled={isUpdating}
            aria-label="Select health score month"
          >
            <optgroup label="Summary Views">
              <option value={`${today.getFullYear()}-all`}>
                All Months ({today.getFullYear()})
              </option>
              <option value="all">All Months (Overall)</option>
            </optgroup>
            {Object.keys(monthsByYear)
              .sort((a, b) => b - a)
              .map((yr) => (
                <optgroup key={yr} label={`Year ${yr}`}>
                  {monthsByYear[yr].map((mKey) => (
                    <option key={mKey} value={mKey}>
                      {formatMonthLabel(mKey)} {mKey === currentMonthKey ? '• Current' : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
          <button
            type="button"
            onClick={() => fetchScore(activeMonthKey)}
            className="btn-refresh-health"
            title="Recalculate Score"
            id="btn-refresh-health-score"
            disabled={isUpdating}
          >
            {isUpdating ? '…' : '↻ Refresh'}
          </button>
        </div>
      </div>

      <div className="health-card-body">
        {/* Gauge & Main Score Summary */}
        <div className="gauge-section">
          <div className="gauge-wrapper">
            <svg className="gauge-svg" viewBox="0 0 128 128">
              {/* Background track circle */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                className="gauge-bg"
                strokeWidth="10"
              />
              {/* Animated Progress circle */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                className="gauge-fill"
                strokeWidth="10"
                stroke={scoreColor}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 64 64)"
              />
            </svg>

            <div className="gauge-center-text">
              <span className="gauge-score-num" style={{ color: scoreColor }}>
                {has_data ? Number(total_score).toFixed(1) : '—'}
              </span>
              <span className="gauge-scale">/ 100</span>
              <span
                className="gauge-grade-badge"
                style={{ background: scoreBg, color: scoreColor, borderColor: scoreColor }}
              >
                {has_data ? `Grade ${grade}` : 'No Data'}
              </span>
            </div>
          </div>

          <div className="gauge-status-block">
            <div className="status-label-badge" style={{ color: scoreColor }}>
              {status}
            </div>
            <p className="status-summary-text">{summary}</p>
          </div>
        </div>

        {/* Breakdown Sub-scores */}
        <div className="breakdown-section">
          <h4 className="section-mini-heading">3-Pillar Breakdown</h4>

          {/* 1. Savings Rate */}
          <div className="pillar-item" id="pillar-savings">
            <div className="pillar-header">
              <div className="pillar-title-group">
                <span className="pillar-icon">💰</span>
                <span className="pillar-name">Savings Rate</span>
              </div>
              <span className="pillar-score-text">
                <strong>{savings.score ?? 0}</strong> / 40 pts
              </span>
            </div>
            <div className="pillar-progress-track">
              <div
                className="pillar-progress-fill fill-savings"
                style={{ width: `${Math.min(100, savings.percentage || 0)}%` }}
              ></div>
            </div>
            <div className="pillar-meta">
              <span>{has_data ? `${savings.actual_rate}% net savings rate` : 'No monthly activity'}</span>
              <span>
                ₹{(savings.saved_amount ?? 0).toLocaleString()} saved
                {has_data && savings.income > 0 ? ` / ₹${savings.income.toLocaleString()}` : ''}
              </span>
            </div>
          </div>

          {/* 2. Budget Adherence */}
          <div className="pillar-item" id="pillar-budget">
            <div className="pillar-header">
              <div className="pillar-title-group">
                <span className="pillar-icon">🎯</span>
                <span className="pillar-name">Budget Adherence</span>
              </div>
              <span className="pillar-score-text">
                <strong>{budget.score ?? 0}</strong> / 30 pts
              </span>
            </div>
            <div className="pillar-progress-track">
              <div
                className="pillar-progress-fill fill-budget"
                style={{ width: `${Math.min(100, budget.percentage || 0)}%` }}
              ></div>
            </div>
            <div className="pillar-meta">
              <span>
                {!has_data
                  ? 'No spending recorded'
                  : budget.is_within_budget
                  ? 'Within budget limit'
                  : `Exceeded by ₹${budget.overspend_amount?.toLocaleString()}`}
              </span>
              <span>
                ₹{(budget.spend ?? 0).toLocaleString()} / ₹{(budget.budget_limit ?? 0).toLocaleString()}
              </span>
            </div>
          </div>

          {/* 3. Spending Volatility */}
          <div className="pillar-item" id="pillar-volatility">
            <div className="pillar-header">
              <div className="pillar-title-group">
                <span className="pillar-icon">🌊</span>
                <span className="pillar-name">Spending Stability</span>
              </div>
              <span className="pillar-score-text">
                <strong>{volatility.score ?? 0}</strong> / 30 pts
              </span>
            </div>
            <div className="pillar-progress-track">
              <div
                className="pillar-progress-fill fill-volatility"
                style={{ width: `${Math.min(100, volatility.percentage || 0)}%` }}
              ></div>
            </div>
            <div className="pillar-meta">
              <span>
                {!has_data
                  ? 'No spending data'
                  : volatility.coefficient_of_variation <= 0.15
                  ? `High consistency across ${is_all_months ? 'months' : 'weeks'}`
                  : volatility.coefficient_of_variation <= 0.45
                  ? `Moderate ${is_all_months ? 'monthly' : 'weekly'} fluctuation`
                  : `Erratic ${is_all_months ? 'monthly' : 'weekly'} spend spikes`}
              </span>
              <span>CV: {volatility.coefficient_of_variation ?? 0}</span>
            </div>
          </div>
        </div>

        {/* Actionable Tips Column */}
        <div className="tips-section">
          <h4 className="section-mini-heading">
            <span style={{ marginRight: '0.4rem' }}>💡</span>
            Tailored Financial Tips
          </h4>
          <div className="tips-list">
            {tips && tips.length > 0 ? (
              tips.map((tip, idx) => (
                <div key={idx} className="tip-card" id={`tip-item-${idx}`}>
                  <div className="tip-bullet">#{idx + 1}</div>
                  <p className="tip-text">{tip}</p>
                </div>
              ))
            ) : (
              <p className="no-tips">Keep up the great habits! Your financial health is solid.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
