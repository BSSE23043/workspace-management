import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { checkInToShift, checkOutOfShift, fetchAttendanceStatus } from '../../services/attendanceApi';
import { calculateHaversineDistance } from '../../utils/geofence';
import { formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import CampusMapPreview from '../../components/maps/CampusMapPreview';
import { Alert, Button, Card, Chip, ChipGroup, Icon, Loader, SectionTitle, useToast } from '../../components/ui';

// Web port of AttendanceActionScreen. The company geofence, shift window and
// punches come from MySQL; the backend re-checks the distance on every punch.
// Location source: the browser's real GPS, or the mobile app's demo
// "simulate inside / outside" positions placed relative to the office.
const METERS_PER_DEG_LAT = 111320;
const offsetNorth = (lat, lng, meters) => ({ lat: lat + meters / METERS_PER_DEG_LAT, lng });

const AttendancePage = () => {
  const { currentUser } = useAuth();
  const toast = useToast();
  const email = currentUser?.email;

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [punching, setPunching] = useState(false);
  const [mode, setMode] = useState('INSIDE'); // INSIDE | OUTSIDE | DEVICE
  const [devicePos, setDevicePos] = useState(null);
  const [locating, setLocating] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(null);

  const loadStatus = useCallback(async () => {
    if (!email) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setStatusError('');
    try {
      setStatus(await fetchAttendanceStatus(email));
      setLastRefreshed(new Date());
    } catch (err) {
      setStatusError(err.message || 'Unable to load attendance status.');
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const company = status?.company || {};
  const hasGeofence = company.geofenceLat != null && company.geofenceLng != null;
  const officeLat = Number(company.geofenceLat);
  const officeLng = Number(company.geofenceLng);
  const radius = Number(company.geofenceRadiusM) || 200;

  const simulated = {
    INSIDE: hasGeofence ? offsetNorth(officeLat, officeLng, Math.min(15, radius / 4)) : null,
    OUTSIDE: hasGeofence ? offsetNorth(officeLat, officeLng, radius + 400) : null,
  };
  const userPos = mode === 'DEVICE' ? devicePos : simulated[mode];
  const distance = hasGeofence && userPos ? calculateHaversineDistance(userPos.lat, userPos.lng, officeLat, officeLng) : null;
  const isInside = distance != null && distance <= radius;
  const distanceFor = (pos) => (pos ? calculateHaversineDistance(pos.lat, pos.lng, officeLat, officeLng) : '—');

  const todayRecord = status?.today || null;
  const isCheckedIn = Boolean(todayRecord?.checkInTime);
  const isCompleted = Boolean(todayRecord?.checkInTime && todayRecord?.checkOutTime);
  const recentLogs = (status?.logs || []).slice(0, 5);

  const locateDevice = () => {
    if (!navigator.geolocation) {
      toast.error('GPS Unavailable', 'This browser does not support location access.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDevicePos({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) });
        setMode('DEVICE');
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        toast.error('Location Not Available', err.message || 'Allow location access in your browser and try again.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handlePunch = async () => {
    if (!userPos) {
      toast.error('No Location', 'Pick a location source first.');
      return;
    }
    if (!isInside) {
      toast.error(
        'Punch Blocked (Out of Bounds)',
        `Your distance is ${distance}m, exceeding the ${radius}m company geofence. Check-in/out is disabled.`
      );
      return;
    }
    setPunching(true);
    try {
      const punch = isCheckedIn ? checkOutOfShift : checkInToShift;
      setStatus(await punch({ userEmail: email, latitude: userPos.lat, longitude: userPos.lng }));
      toast.success(
        isCheckedIn ? 'Check-Out Confirmed' : 'Check-In Confirmed',
        isCheckedIn
          ? 'You have successfully punched out of your current shift.'
          : `You have successfully punched in within the ${radius}m geofence.`
      );
    } catch (err) {
      toast.error(isCheckedIn ? 'Check-Out Failed' : 'Check-In Failed', err.message || 'Unable to record attendance right now.');
    } finally {
      setPunching(false);
    }
  };

  const handleRefresh = () => {
    if (mode === 'DEVICE') locateDevice();
    loadStatus();
  };

  if (loading && !status) {
    return (
      <Page eyebrow="GPS Haversine Telemetry" title="Check-In & Check-Out" back="/employee">
        <Loader label="Syncing attendance…" />
      </Page>
    );
  }

  return (
    <Page eyebrow="GPS Haversine Telemetry" title="Check-In & Check-Out" back="/employee">
      {Boolean(statusError) && (
        <Alert tone="danger" title="Attendance unavailable" action={<Button size="sm" variant="outline" icon="refresh" onClick={loadStatus}>Retry</Button>}>
          {statusError}
        </Alert>
      )}
      {status && !hasGeofence && (
        <Alert tone="warning" title="Geofence not configured">
          Your Company Administrator has not set the office location yet, so attendance cannot be marked.
        </Alert>
      )}

      <div className="grid-2 align-start">
        <div className="stack">
          {hasGeofence && (
            <div className="attendance-map">
              <CampusMapPreview coordinate={{ latitude: officeLat, longitude: officeLng }} radius={radius} />
              {distance != null && (
                <span className={`attendance-pin ${isInside ? 'is-inside' : 'is-outside'}`}>
                  <Icon name="location" size={13} /> Your Location ({distance}m)
                </span>
              )}
            </div>
          )}

          <Card title="Location Source" subtitle="Simulate a GPS position (Haversine formula tester) or use this device's GPS">
            <ChipGroup>
              <Chip
                label={`Inside ${radius}m (${distanceFor(simulated.INSIDE)}m)`}
                selected={mode === 'INSIDE'}
                onClick={() => setMode('INSIDE')}
                disabled={!hasGeofence}
              />
              <Chip
                label={`Outside ${radius}m (${distanceFor(simulated.OUTSIDE)}m - Blocked)`}
                selected={mode === 'OUTSIDE'}
                onClick={() => setMode('OUTSIDE')}
                disabled={!hasGeofence}
              />
              <Chip
                label={locating ? 'Locating…' : devicePos ? `My Device GPS (±${devicePos.accuracy}m)` : 'Use My Device GPS'}
                icon="location"
                selected={mode === 'DEVICE'}
                onClick={locateDevice}
                disabled={!hasGeofence || locating}
              />
            </ChipGroup>
          </Card>

          {hasGeofence && distance != null && (
            <div className={`geofence-card ${isInside ? 'is-inside' : 'is-outside'}`}>
              <strong>
                <Icon name={isInside ? 'shield-checkmark' : 'alert-circle'} size={16} />{' '}
                {isInside
                  ? `Geofence Perimeter Validated • Within ${radius}m Limit`
                  : 'Geofence Validation Failed • Outside Perimeter'}
              </strong>
              <dl className="geofence-grid">
                <div>
                  <dt>Radial Distance</dt>
                  <dd>{distance}m</dd>
                </div>
                <div>
                  <dt>Allowed Radius</dt>
                  <dd>{radius}m</dd>
                </div>
                <div>
                  <dt>Office</dt>
                  <dd>{company.name || '—'}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{mode === 'DEVICE' ? 'Device GPS' : 'Simulated'}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        <div className="stack">
          <Card>
            <p className="shift-line">
              <Icon name="time" size={16} /> Shift Window:{' '}
              <strong>{status?.schedule ? `${status.schedule.startTime} – ${status.schedule.endTime}` : status ? 'Not configured' : '—'}</strong>
            </p>
            <p className="text-secondary mt-8">
              {todayRecord
                ? `Today: In ${todayRecord.checkInTime || '—'} • Out ${todayRecord.checkOutTime || '—'}`
                : 'No punch recorded today.'}
            </p>
            {lastRefreshed && <p className="field-help">Synced at {lastRefreshed.toLocaleTimeString()}</p>}
          </Card>

          <Button
            size="lg"
            fullWidth
            icon={isCompleted ? 'checkmark-circle' : 'time'}
            variant={isCompleted ? 'soft' : isCheckedIn ? 'danger' : 'primary'}
            loading={punching}
            disabled={loading || Boolean(statusError) || !hasGeofence || isCompleted}
            onClick={handlePunch}
          >
            {isCompleted ? 'Attendance Completed for Today' : isCheckedIn ? 'Check Out of Current Shift' : 'Check In to Current Shift'}
          </Button>
          <Button variant="secondary" icon="refresh" fullWidth loading={loading || locating} onClick={handleRefresh}>
            Force GPS Refresh
          </Button>

          <SectionTitle>Recent Punch Logs</SectionTitle>
          <Card>
            {recentLogs.length === 0 ? (
              <p className="text-secondary">No punches yet — use the Check In button above.</p>
            ) : (
              <ul className="list">
                {recentLogs.map((log) => (
                  <li key={log.id || log.date} className="list-item">
                    <Icon
                      name="checkmark-circle"
                      size={16}
                      className={log.status === 'PRESENT' || log.status === 'CORRECTED_PRESENT' ? 'tone-text-success' : 'tone-text-warning'}
                    />
                    <div className="list-item-main">
                      <div className="list-item-title">
                        {formatDate(log.date)} • Check-In {log.checkInTime || '—'}
                        {log.checkOutTime ? ` • Out ${log.checkOutTime}` : ''}
                      </div>
                      <div className="list-item-sub">
                        {log.distanceMeters > 0 ? `Radial: ${log.distanceMeters}m` : 'Manual Entry'}
                        {log.isGeofenceVerified ? ' • Verified' : ''}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
};

export default AttendancePage;
