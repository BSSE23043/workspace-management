import { daysBetween } from '../../utils/dates';
import { Chip, ChipGroup, Icon } from '../../components/ui';

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

// Live dual-deadline check: buffer = client due − internal due (days).
export const DeadlineCheck = ({ internalDeadline, clientDeadline }) => {
  const diff = daysBetween(internalDeadline, clientDeadline);
  return diff < 0 ? (
    <p className="note-box tone-danger deadline-check">
      <Icon name="alert-triangle" size={14} /> DEADLINE CONFLICT: Internal date exceeds Client deadline by {Math.abs(diff)} day
      {Math.abs(diff) === 1 ? '' : 's'}!
    </p>
  ) : (
    <p className="note-box tone-success deadline-check">
      <Icon name="checkmark-circle" size={14} /> Schedule Safe: {diff} day{diff === 1 ? '' : 's'} buffer before client delivery.
    </p>
  );
};

// Multi-select of the manager's direct reports (at least one stays selected).
export const EngineerPicker = ({ engineers, selected, onChange }) => {
  const toggle = (id) => {
    if (selected.includes(id)) {
      if (selected.length > 1) onChange(selected.filter((x) => x !== id));
    } else {
      onChange([...selected, id]);
    }
  };
  if (engineers.length === 0) {
    return <p className="field-help">No employees report to you yet, so a task cannot be assigned.</p>;
  }
  return (
    <ChipGroup>
      {engineers.map((e) => (
        <Chip key={e.id} icon={selected.includes(e.id) ? 'checkmark' : undefined} label={e.name} selected={selected.includes(e.id)} onClick={() => toggle(e.id)} />
      ))}
    </ChipGroup>
  );
};

export const PriorityPicker = ({ value, onChange }) => (
  <ChipGroup>
    {PRIORITIES.map((p) => (
      <Chip key={p} label={p} selected={value === p} onClick={() => onChange(p)} />
    ))}
  </ChipGroup>
);

export const taskHasConflict = (t) => Boolean(t.hasConflict) || t.bufferDays < 0;
