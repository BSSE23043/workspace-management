import { forwardRef, useId, useState } from 'react';
import Icon from './Icon';

// Web version of the mobile AppInput: label, inline `!` error, helper text,
// password eye toggle and the "Locked (Admin Managed)" read-only badge.
const FieldShell = ({ id, label, error, helperText, locked, children }) => (
  <div className={`field ${error ? 'has-error' : ''}`}>
    {label && (
      <label className="field-label" htmlFor={id}>
        <span>{label}</span>
        {locked && (
          <span className="locked-badge">
            <Icon name="lock-closed" size={10} /> Locked (Admin Managed)
          </span>
        )}
      </label>
    )}
    {children}
    {Boolean(error) && <p className="field-error">! {error}</p>}
    {!error && helperText && <p className="field-help">{helperText}</p>}
  </div>
);

export const Input = forwardRef(
  ({ label, error, helperText, type = 'text', locked = false, className = '', ...rest }, ref) => {
    const id = useId();
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password';

    return (
      <FieldShell id={id} label={label} error={error} helperText={helperText} locked={locked}>
        <div className={`input-wrap ${locked ? 'is-locked' : ''}`}>
          <input
            ref={ref}
            id={id}
            className={`input ${className}`}
            type={isPassword && showPassword ? 'text' : type}
            readOnly={locked || rest.readOnly}
            aria-invalid={Boolean(error) || undefined}
            {...rest}
          />
          {isPassword && (
            <button
              type="button"
              className="input-adornment"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              <Icon name={showPassword ? 'eye-off' : 'eye'} size={14} />
            </button>
          )}
          {locked && (
            <span className="input-adornment" aria-hidden="true">
              <Icon name="lock-closed" size={12} />
            </span>
          )}
        </div>
      </FieldShell>
    );
  }
);
Input.displayName = 'Input';

export const TextArea = forwardRef(({ label, error, helperText, rows = 4, ...rest }, ref) => {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} helperText={helperText}>
      <textarea ref={ref} id={id} rows={rows} className="input textarea" {...rest} />
    </FieldShell>
  );
});
TextArea.displayName = 'TextArea';

export const Select = forwardRef(({ label, error, helperText, options = [], placeholder, ...rest }, ref) => {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} helperText={helperText}>
      <select ref={ref} id={id} className="input select" {...rest}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
});
Select.displayName = 'Select';

export const Switch = ({ checked, onChange, label, description, disabled }) => (
  <label className={`switch-row ${disabled ? 'is-disabled' : ''}`}>
    <span className="switch-text">
      <span className="switch-label">{label}</span>
      {description && <span className="switch-desc">{description}</span>}
    </span>
    <input
      type="checkbox"
      role="switch"
      className="switch-input"
      checked={Boolean(checked)}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.checked)}
    />
    <span className="switch-track" aria-hidden="true" />
  </label>
);

export default Input;
