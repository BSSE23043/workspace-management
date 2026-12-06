// Status pill. tone: neutral | primary | success | warning | danger | info
const STATUS_TONES = {
  PENDING: 'warning',
  OPEN: 'warning',
  APPROVED: 'success',
  RESOLVED: 'success',
  DONE: 'success',
  COMPLETED: 'success',
  PRESENT: 'success',
  CORRECTED_PRESENT: 'info',
  IN_PROGRESS: 'info',
  TO_DO: 'neutral',
  REJECTED: 'danger',
  ABSENT: 'danger',
  ON_LEAVE: 'primary',
  HIGH: 'danger',
  CRITICAL: 'danger',
  MEDIUM: 'warning',
  LOW: 'neutral',
};

export const toneForStatus = (status) => STATUS_TONES[String(status || '').toUpperCase()] || 'neutral';

export const Badge = ({ children, tone = 'neutral', className = '' }) => (
  <span className={`badge badge-${tone} ${className}`}>{children}</span>
);

export const StatusBadge = ({ status, label }) => (
  <Badge tone={toneForStatus(status)}>{label || String(status || '').replace(/_/g, ' ')}</Badge>
);

export default Badge;
