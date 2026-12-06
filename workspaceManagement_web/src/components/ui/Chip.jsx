import Icon from './Icon';

// Web version of the mobile ChipButton. variant: chip | pill | tab | day
export const Chip = ({ label, selected = false, onClick, variant = 'chip', icon, count, disabled }) => (
  <button
    type="button"
    className={`chip chip-${variant} ${selected ? 'is-selected' : ''}`}
    aria-pressed={selected}
    onClick={onClick}
    disabled={disabled}
  >
    {icon && <Icon name={icon} size={12} />}
    <span>{label}</span>
    {count !== undefined && <span className="chip-count">{count}</span>}
  </button>
);

export const ChipGroup = ({ children, className = '' }) => (
  <div className={`chip-group ${className}`}>{children}</div>
);

// Segmented control (the mobile `segment` chip variant).
export const Segmented = ({ options, value, onChange }) => (
  <div className="segmented" role="tablist">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        role="tab"
        aria-selected={value === o.value}
        className={`segmented-item ${value === o.value ? 'is-selected' : ''}`}
        onClick={() => onChange(o.value)}
      >
        {o.label}
      </button>
    ))}
  </div>
);

export default Chip;
