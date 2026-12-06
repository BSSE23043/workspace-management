import { STORAGE_KEYS, getItem, setItem } from '../storage';
import { todayStr } from '../../utils/dates';

// Port of the mobile attendanceService (@wms_attendance): punch logs used by
// the HR company-wide log, payroll estimates and the manager team view.
export const loadAttendance = () => {
  const stored = getItem(STORAGE_KEYS.ATTENDANCE, []);
  return Array.isArray(stored) ? stored : [];
};

export const saveAttendance = (logs) => setItem(STORAGE_KEYS.ATTENDANCE, logs);

const nowTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const nowDate = () => todayStr();

export const checkIn = ({
  userId,
  userName,
  department,
  distanceMeters = 14.2,
  isGeofenceVerified = true,
  terminal = 'Web Portal',
  bssid = '',
}) => {
  const timeStr = nowTime();
  const dateStr = nowDate();
  const logs = loadAttendance();
  const existing = logs.find((l) => l.userId === userId && l.date === dateStr);
  const status = isGeofenceVerified ? 'PRESENT' : 'ABSENT';
  const statusCategory = isGeofenceVerified ? 'PRESENT & VERIFIED' : 'UNEXCUSED ABSENT';
  if (existing) {
    Object.assign(existing, { checkInTime: timeStr, distanceMeters, isGeofenceVerified, status, statusCategory });
  } else {
    logs.unshift({
      id: `ATT-${Date.now()}`,
      userId,
      userName,
      department: department || '',
      date: dateStr,
      checkInTime: timeStr,
      checkOutTime: null,
      distanceMeters,
      status,
      statusCategory,
      terminal,
      bssid,
      isGeofenceVerified,
    });
  }
  return saveAttendance(logs);
};

export const checkOut = ({ userId }) => {
  const logs = loadAttendance();
  const record = logs.find((l) => l.userId === userId && l.date === nowDate());
  if (record) record.checkOutTime = nowTime();
  return saveAttendance(logs);
};

// HR corrects (overrides) a punch record for a user/date.
export const overrideAttendance = ({ userId, date, checkInTime, checkOutTime, note, userName }) => {
  const timeStr = nowTime();
  const dateStr = date || nowDate();
  const inStr = checkInTime || timeStr;
  const outStr = checkOutTime || timeStr;
  const logs = loadAttendance();
  const record = logs.find((l) => l.userId === userId && l.date === dateStr);
  if (record) {
    Object.assign(record, {
      checkInTime: inStr,
      checkOutTime: outStr,
      status: 'CORRECTED_PRESENT',
      statusCategory: 'HR CORRECTED RECORDS',
      correctionNote: note || 'HR Corrected via ticket override',
    });
  } else {
    logs.unshift({
      id: `ATT-OVR-${Date.now()}`,
      userId,
      userName: userName || 'Employee',
      department: '',
      date: dateStr,
      checkInTime: inStr,
      checkOutTime: outStr,
      distanceMeters: 0,
      status: 'CORRECTED_PRESENT',
      statusCategory: 'HR CORRECTED RECORDS',
      correctionNote: note || 'HR Corrected via ticket override',
      terminal: 'Manual Override Bay',
      isGeofenceVerified: false,
    });
  }
  return saveAttendance(logs);
};
