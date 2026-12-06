import Icon from './Icon';

// Web version of the mobile AppButton.
// variant: primary | secondary | outline | danger | dangerSoft | success | ghost | soft
// size:    xs | sm | md | lg
export const Button = ({
  children,
  title,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = false,
  type = 'button',
  className = '',
  ...rest
}) => {
  const label = children ?? title;
  const iconEl = loading ? (
    <span className="spinner spinner-sm" aria-hidden="true" />
  ) : icon ? (
    <Icon name={icon} size={size === 'lg' ? 17 : 14} />
  ) : null;

  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size} ${fullWidth ? 'btn-block' : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {iconPosition === 'left' && iconEl}
      {label != null && <span>{label}</span>}
      {iconPosition === 'right' && iconEl}
    </button>
  );
};

export const IconButton = ({ icon, label, size = 18, className = '', ...rest }) => (
  <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...rest}>
    <Icon name={icon} size={size} />
  </button>
);

export default Button;
