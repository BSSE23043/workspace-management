import { useState } from 'react';
import Icon from './Icon';

export const Spinner = ({ size = 'md', label }) => (
  <span className="spinner-wrap" role="status">
    <span className={`spinner spinner-${size}`} aria-hidden="true" />
    {label && <span className="spinner-label">{label}</span>}
  </span>
);

export const Loader = ({ label = 'Loading…' }) => (
  <div className="loader-block">
    <Spinner size="lg" label={label} />
  </div>
);

// Inline message box. tone: info | success | warning | danger
export const Alert = ({ tone = 'info', title, children, action }) => (
  <div className={`alert alert-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
    <Icon
      name={tone === 'success' ? 'checkmark-circle' : tone === 'info' ? 'alert-circle' : 'alert-triangle'}
      size={14}
    />
    <div className="alert-body">
      {title && <strong>{title}</strong>}
      {children && <div>{children}</div>}
    </div>
    {action}
  </div>
);

export const useInlineFeedback = () => {
  const [feedback, setFeedback] = useState(null);
  const showFeedback = (tone, title, message) => setFeedback({ tone, title, message });
  return { feedback, showFeedback, clearFeedback: () => setFeedback(null) };
};

export const InlineFeedback = ({ feedback }) =>
  feedback ? (
    <Alert tone={feedback.tone} title={feedback.title}>
      {feedback.message}
    </Alert>
  ) : null;

export const EmptyState = ({ icon = 'document-text', title, message, action }) => (
  <div className="empty-state">
    <span className="empty-icon">
      <Icon name={icon} size={22} />
    </span>
    <h4>{title}</h4>
    {message && <p>{message}</p>}
    {action}
  </div>
);

export const ProgressBar = ({ value = 0, tone = 'primary', showLabel = false }) => {
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return (
    <div className="progress-row">
      <div
        className={`progress progress-${tone}`}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      {showLabel && <span className="progress-label">{pct}%</span>}
    </div>
  );
};

// KPI tile used by every dashboard's 2x2 / 4-up grid.
export const StatCard = ({ label, value, hint, icon, tone = 'primary', onClick }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={`stat stat-${tone}`} onClick={onClick}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && (
          <span className="stat-icon">
            <Icon name={icon} size={14} />
          </span>
        )}
      </div>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </Tag>
  );
};

export const StatGrid = ({ children }) => <div className="stat-grid">{children}</div>;
