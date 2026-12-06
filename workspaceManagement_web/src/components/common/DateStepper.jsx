import { addDays, formatDate, todayStr } from '../../utils/dates';
import { Button, Icon, IconButton } from '../ui';

// Day stepper + native date picker (mobile: arrows + DatePickerModal).
export const DateStepper = ({ value, onChange, label = 'Pick a date' }) => {
  const today = todayStr();
  return (
    <div className="date-bar">
      <IconButton icon="chevron-back" label="Previous day" onClick={() => onChange(addDays(value, -1))} />
      <label className="date-display">
        <Icon name="calendar" size={16} />
        <span>
          {formatDate(value)}
          {value === today ? ' (Today)' : ''}
        </span>
        <input type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label={label} />
      </label>
      <IconButton icon="chevron-forward" label="Next day" onClick={() => onChange(addDays(value, 1))} />
      <Button size="sm" variant={value === today ? 'primary' : 'outline'} onClick={() => onChange(today)}>
        Today
      </Button>
    </div>
  );
};

export default DateStepper;
