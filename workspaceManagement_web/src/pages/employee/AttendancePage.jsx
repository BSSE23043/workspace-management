import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  checkInToShift,
  checkOutOfShiftWithSelfie,
  fetchAttendanceStatus,
} from '../../services/attendanceApi';
import { calculateHaversineDistance } from '../../utils/geofence';
import { formatDate } from '../../utils/dates';
import { Page } from '../../components/layout/AppShell';
import CampusMapPreview from '../../components/maps/CampusMapPreview';
import {
  Alert,
  Button,
  Card,
  Chip,
  ChipGroup,
  Icon,
  InlineFeedback,
  Input,
  Loader,
  Modal,
  SectionTitle,
  useInlineFeedback,
} from '../../components/ui';

// Web port of AttendanceActionScreen. The company geofence, shift window and
// punches come from MySQL; the backend re-checks the distance on every punch.
// Employees use device GPS only. Manager attendance keeps the web-only testing
// location controls used by the shared attendance page.
const METERS_PER_DEG_LAT = 111320;
const MAX_ATTENDANCE_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_ATTENDANCE_PHOTO_DIMENSION = 1200;
const offsetNorth = (lat, lng, meters) => ({ lat: lat + meters / METERS_PER_DEG_LAT, lng });

const prepareAttendancePhoto = (capturedPhoto) =>
  new Promise((resolve, reject) => {
    if (!capturedPhoto?.type?.startsWith('image/')) {
      reject(new Error('The camera did not return a valid image.'));
      return;
    }

    const sourceUrl = URL.createObjectURL(capturedPhoto);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(sourceUrl);
      if (!image.naturalWidth || !image.naturalHeight) {
        reject(new Error('The captured photo has no readable image dimensions.'));
        return;
      }
      const scale = Math.min(
        1,
        MAX_ATTENDANCE_PHOTO_DIMENSION / image.naturalWidth,
        MAX_ATTENDANCE_PHOTO_DIMENSION / image.naturalHeight
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Could not process the captured photo.'));
        return;
      }

      context.fillStyle = '#FFFFFF';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Could not process the captured photo.'));
            return;
          }
          if (blob.size >= MAX_ATTENDANCE_PHOTO_BYTES) {
            reject(new Error('The processed photo must be smaller than 5 MB.'));
            return;
          }

          try {
            resolve({
              blob,
              photoBase64: canvas.toDataURL('image/jpeg', 0.8),
              previewUrl: URL.createObjectURL(blob),
            });
          } catch (error) {
            reject(error);
          }
        },
        'image/jpeg',
        0.8
      );
    };
    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl);
      reject(new Error('Could not open the captured photo.'));
    };
    image.src = sourceUrl;
  });

const AttendancePage = () => {
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const email = currentUser?.email;
  const isEmployee = currentUser?.role === 'EMPLOYEE';
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const cameraRequestIdRef = useRef(0);
  const cameraReturnStepRef = useRef('none');
  const locationRequestedForRef = useRef(null);

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [punching, setPunching] = useState(false);
  const [mode, setMode] = useState(isEmployee ? 'DEVICE' : 'INSIDE'); // INSIDE | OUTSIDE | DEVICE | MANUAL
  const [devicePos, setDevicePos] = useState(null);
  const [manualPos, setManualPos] = useState(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [showManualLocation, setShowManualLocation] = useState(false);
  const [locating, setLocating] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [selfieStep, setSelfieStep] = useState('none');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraCapturing, setCameraCapturing] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    if (!photo?.previewUrl) return undefined;
    return () => URL.revokeObjectURL(photo.previewUrl);
  }, [photo]);

  useEffect(() => {
    const video = cameraVideoRef.current;
    if (!cameraOpen || !cameraStream || !video) return undefined;
    const requestId = cameraRequestIdRef.current;
    video.srcObject = cameraStream;
    video.play().catch((error) => {
      if (requestId === cameraRequestIdRef.current) {
        setCameraError(error.message || 'Could not start the camera preview.');
      }
    });
    return () => {
      video.srcObject = null;
    };
  }, [cameraOpen, cameraStream]);

  useEffect(
    () => () => {
      cameraRequestIdRef.current += 1;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );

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
  const userPos = isEmployee
    ? devicePos
    : mode === 'DEVICE'
      ? devicePos
      : mode === 'MANUAL'
        ? manualPos
        : simulated[mode];
  const distance = hasGeofence && userPos ? calculateHaversineDistance(userPos.lat, userPos.lng, officeLat, officeLng) : null;
  const isInside = distance != null && distance <= radius;
  const distanceFor = (pos) => (pos ? calculateHaversineDistance(pos.lat, pos.lng, officeLat, officeLng) : '—');

  const todayRecord = status?.today || null;
  const isCheckedIn = Boolean(todayRecord?.checkInTime);
  const isCompleted = Boolean(todayRecord?.checkInTime && todayRecord?.checkOutTime);
  const recentLogs = (status?.logs || []).slice(0, 5);

  const locateDevice = () => {
    if (!navigator.geolocation) {
      showFeedback('danger', 'GPS Unavailable', 'This browser does not support location access.');
      return;
    }
    setMode('DEVICE');
    setDevicePos(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDevicePos({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) });
        setMode('DEVICE');
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        showFeedback('danger', 'Location Not Available', err.message || 'Allow location access in your browser and try again.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    if (
      email &&
      isEmployee &&
      hasGeofence &&
      locationRequestedForRef.current !== email
    ) {
      locationRequestedForRef.current = email;
      locateDevice();
    }
  }, [email, hasGeofence, isEmployee]);

  const handlePunch = async () => {
    if (!userPos) {
      showFeedback('danger', 'No Location', 'Get your current device location before marking attendance.');
      return;
    }
    if (!isInside) {
      showFeedback(
        'danger',
        'Punch Blocked (Out of Bounds)',
        `Your distance is ${distance}m, exceeding the ${radius}m company geofence. Check-in/out is disabled.`
      );
      return;
    }
    if (isCheckedIn) {
      setPhoto(null);
      setSelfieStep('prompt');
      return;
    }
    if (!photo?.photoBase64) {
      showFeedback('danger', 'Check-In Photo Required', 'Take a photo before checking in.');
      return;
    }
    setSelfieStep('preview');
  };

  const applyManualLocation = () => {
    if (!manualLat.trim() || !manualLng.trim()) {
      showFeedback('danger', 'Invalid Location', 'Enter both latitude and longitude.');
      return;
    }
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      showFeedback('danger', 'Invalid Location', 'Enter a latitude from -90 to 90 and a longitude from -180 to 180.');
      return;
    }
    setManualPos({ lat, lng });
    setMode('MANUAL');
    setShowManualLocation(false);
  };

  const startCamera = async () => {
    const requestId = cameraRequestIdRef.current + 1;
    cameraRequestIdRef.current = requestId;
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraStream(null);
    setCameraError('');
    setCameraReady(false);
    setCameraStarting(true);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          window.isSecureContext
            ? 'This browser does not support camera access.'
            : 'Camera access requires a secure page (HTTPS or localhost).'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: MAX_ATTENDANCE_PHOTO_DIMENSION },
          height: { ideal: MAX_ATTENDANCE_PHOTO_DIMENSION },
        },
      });
      if (requestId !== cameraRequestIdRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStreamRef.current = stream;
      setCameraStream(stream);
    } catch (error) {
      if (requestId === cameraRequestIdRef.current) {
        const message =
          error.name === 'NotAllowedError' || error.name === 'SecurityError'
            ? 'Camera permission was denied. Allow camera access in your browser settings and try again.'
            : error.name === 'NotFoundError'
              ? 'No camera was found on this device.'
              : error.name === 'NotReadableError'
                ? 'The camera is already in use by another application.'
                : error.message || 'Unable to open the camera.';
        setCameraError(message);
      }
    } finally {
      if (requestId === cameraRequestIdRef.current) setCameraStarting(false);
    }
  };

  const openPhotoCamera = () => {
    cameraReturnStepRef.current = selfieStep;
    setSelfieStep('none');
    setCameraOpen(true);
    void startCamera();
  };

  const dismissCamera = (restoreStep = true) => {
    cameraRequestIdRef.current += 1;
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraStream(null);
    setCameraReady(false);
    setCameraStarting(false);
    setCameraCapturing(false);
    setCameraOpen(false);
    if (restoreStep) setSelfieStep(cameraReturnStepRef.current);
  };

  const captureCameraPhoto = async () => {
    const video = cameraVideoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setCameraError('The camera preview is not ready yet. Wait a moment and try again.');
      return;
    }

    const requestId = cameraRequestIdRef.current;
    setCameraCapturing(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not capture a photo from the camera.');
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!blob) throw new Error('The camera did not return a usable photo.');
      if (requestId !== cameraRequestIdRef.current) return;

      const nextPhoto = await prepareAttendancePhoto(blob);
      if (requestId !== cameraRequestIdRef.current) {
        URL.revokeObjectURL(nextPhoto.previewUrl);
        return;
      }
      const returnToPreview = isCheckedIn || cameraReturnStepRef.current === 'preview';
      dismissCamera(false);
      setPhoto(nextPhoto);
      if (returnToPreview) setSelfieStep('preview');
    } catch (error) {
      if (requestId === cameraRequestIdRef.current) {
        setCameraError(error.message || 'Could not capture a photo from the camera.');
        setCameraCapturing(false);
      }
    }
  };

  const cancelSelfiePrompt = () => {
    setSelfieStep('none');
    setPhoto(null);
  };

  const cancelPhotoPreview = () => {
    setSelfieStep(isCheckedIn ? 'prompt' : 'none');
    if (isCheckedIn) setPhoto(null);
  };

  const handleMarkAttendance = async () => {
    if (!email) {
      showFeedback('danger', 'Attendance Unavailable', 'Your account is missing an email address.');
      return;
    }
    if (!photo || !userPos || !isInside) {
      showFeedback('danger', 'Location or Photo Required', 'Confirm an in-range location and capture the required attendance photo.');
      return;
    }

    setPunching(true);
    try {
      const updatedStatus = isCheckedIn
        ? await checkOutOfShiftWithSelfie({
            userEmail: email,
            latitude: userPos.lat,
            longitude: userPos.lng,
            selfieBlob: photo.blob,
          })
        : await checkInToShift({
            userEmail: email,
            latitude: userPos.lat,
            longitude: userPos.lng,
            photoBase64: photo.photoBase64,
          });
      setStatus(updatedStatus);
      setSelfieStep('none');
      setPhoto(null);
      showFeedback(
        'success',
        isCheckedIn ? 'Check-Out Confirmed' : 'Check-In Confirmed',
        isCheckedIn
          ? 'You have successfully punched out with selfie verification.'
          : `You have successfully punched in with photo verification within the ${radius}m geofence.`
      );
    } catch (err) {
      showFeedback('danger', isCheckedIn ? 'Check-Out Failed' : 'Check-In Failed', err.message || 'Unable to record attendance right now.');
    } finally {
      setPunching(false);
    }
  };

  const handleRefresh = () => {
    loadStatus();
    locateDevice();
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
      <InlineFeedback feedback={feedback} />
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
                <CampusMapPreview
                  coordinate={{ latitude: officeLat, longitude: officeLng }}
                  radius={radius}
                  userCoordinate={userPos ? { latitude: userPos.lat, longitude: userPos.lng } : null}
                  showLocationControls
                />
              {distance != null && (
                <span className={`attendance-pin ${isInside ? 'is-inside' : 'is-outside'}`}>
                  <Icon name="location" size={13} /> Your Location ({distance}m)
                </span>
              )}
            </div>
          )}

          <Card
            title={isEmployee ? 'Device Location' : 'Location Source'}
            subtitle={
              isEmployee
                ? 'Attendance uses your current device GPS location.'
                : "Use device GPS, simulate a position, or enter coordinates manually."
            }
          >
            {isEmployee ? (
              <>
                <Button
                  variant="outline"
                  icon="location"
                  fullWidth
                  loading={locating}
                  disabled={!hasGeofence || locating}
                  onClick={locateDevice}
                >
                  {devicePos ? `Refresh Device GPS (±${devicePos.accuracy}m)` : 'Get My Device Location'}
                </Button>
                {devicePos && <p className="field-help mt-8">Using the location reported by this device.</p>}
              </>
            ) : (
              <>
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
                <Button
                  variant="outline"
                  icon="location"
                  fullWidth
                  className="mt-8"
                  onClick={() => setShowManualLocation((visible) => !visible)}
                >
                  {showManualLocation ? 'Hide Manual Location' : 'Set Manual Location'}
                </Button>
                {showManualLocation && (
                  <div className="mt-12">
                    <div className="grid-2">
                      <Input
                        label="Latitude"
                        type="number"
                        step="any"
                        min="-90"
                        max="90"
                        value={manualLat}
                        onChange={(event) => setManualLat(event.target.value)}
                        placeholder="e.g. 31.5204"
                      />
                      <Input
                        label="Longitude"
                        type="number"
                        step="any"
                        min="-180"
                        max="180"
                        value={manualLng}
                        onChange={(event) => setManualLng(event.target.value)}
                        placeholder="e.g. 74.3587"
                      />
                    </div>
                    <Button variant="primary" icon="checkmark-circle" fullWidth onClick={applyManualLocation}>
                      Apply Location
                    </Button>
                  </div>
                )}
              </>
            )}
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
                  <dt>GPS Accuracy</dt>
                  <dd>
                    {isEmployee || mode === 'DEVICE'
                      ? `±${devicePos?.accuracy}m`
                      : mode === 'MANUAL'
                        ? '±5m (manual)'
                        : 'Simulated'}
                  </dd>
                </div>
                <div>
                  <dt>Your Coordinates</dt>
                  <dd>{userPos ? `${userPos.lat.toFixed(5)}, ${userPos.lng.toFixed(5)}` : '—'}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>
                    {isEmployee || mode === 'DEVICE'
                      ? 'Device GPS'
                      : mode === 'MANUAL'
                        ? 'Manual Override'
                        : 'Simulated'}
                  </dd>
                </div>
                <div>
                  <dt>Office</dt>
                  <dd>{company.name || '—'}</dd>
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
            {status?.schedule && (
              <p className="text-secondary mt-8">
                Check-in: {status.schedule.checkInWindowStart}–{status.schedule.checkInWindowEnd}
                {' • '}
                Check-out: {status.schedule.checkOutWindowStart}–{status.schedule.checkOutWindowEnd}
              </p>
            )}
            {lastRefreshed && <p className="field-help">Synced at {lastRefreshed.toLocaleTimeString()}</p>}
          </Card>

          {!isCheckedIn && !isCompleted && (
            <Card title="Check-In Photo" subtitle="A photo is required at check-in and can be reviewed by HR with your attendance record.">
              {photo && (
                <img
                  src={photo.previewUrl}
                  alt="Check-in photo preview"
                  className="attendance-inline-photo"
                />
              )}
              <Button variant="outline" icon="camera" fullWidth onClick={openPhotoCamera}>
                {photo ? 'Retake Check-In Photo' : 'Take Check-In Photo'}
              </Button>
            </Card>
          )}
          <Button
            size="lg"
            fullWidth
            icon={isCompleted ? 'checkmark-circle' : 'time'}
            variant={isCompleted ? 'soft' : isCheckedIn ? 'danger' : 'primary'}
            loading={punching}
            disabled={
              loading ||
              Boolean(statusError) ||
              !hasGeofence ||
              isCompleted ||
              !userPos ||
              !isInside ||
              (!isCheckedIn && !photo?.photoBase64)
            }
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

      <Modal
        open={selfieStep === 'prompt'}
        title="Take a Selfie"
        subtitle="Capture a selfie to verify your presence before checking out."
        onClose={cancelSelfiePrompt}
        footer={
          <>
            <Button variant="secondary" onClick={cancelSelfiePrompt}>Cancel</Button>
            <Button variant="primary" icon="camera" onClick={openPhotoCamera}>Take Selfie</Button>
          </>
        }
      >
        <p className="text-secondary">
          You are within the office geofence. Please capture a selfie before marking attendance.
        </p>
      </Modal>

      <Modal
        open={selfieStep === 'preview'}
        title={isCheckedIn ? 'Your Selfie' : 'Your Check-In Photo'}
        subtitle="Review the photo before marking attendance. You can replace it or cancel."
        onClose={cancelPhotoPreview}
        width={520}
        footer={
          <>
            <Button variant="secondary" onClick={cancelPhotoPreview}>Cancel</Button>
            <Button variant="outline" icon="refresh" onClick={openPhotoCamera}>Replace</Button>
            <Button
              variant="success"
              icon="checkmark-circle"
              loading={punching}
              onClick={handleMarkAttendance}
            >
              Mark Attendance
            </Button>
          </>
        }
      >
        {photo && (
          <img
            src={photo.previewUrl}
            alt={isCheckedIn ? 'Attendance selfie preview' : 'Check-in photo preview'}
            className="attendance-photo-preview"
          />
        )}
      </Modal>

      <Modal
        open={cameraOpen}
        title={isCheckedIn ? 'Take a Selfie' : 'Take Check-In Photo'}
        subtitle="Allow camera access, position your face in view, then capture the photo."
        onClose={() => dismissCamera()}
        width={600}
        footer={
          <>
            <Button variant="secondary" onClick={() => dismissCamera()}>Cancel</Button>
            <Button
              variant="primary"
              icon="camera"
              loading={cameraStarting || cameraCapturing}
              disabled={!cameraReady || cameraCapturing}
              onClick={captureCameraPhoto}
            >
              Capture Photo
            </Button>
          </>
        }
      >
        {cameraError && <Alert tone="danger" title="Camera unavailable">{cameraError}</Alert>}
        {!cameraStream && !cameraError && (
          <p className="text-secondary">Waiting for the camera permission prompt…</p>
        )}
        {cameraStream && (
          <div className="attendance-camera-frame">
            <video
              ref={cameraVideoRef}
              autoPlay
              playsInline
              muted
              onCanPlay={() => setCameraReady(true)}
              aria-label="Live front camera preview"
            />
          </div>
        )}
        {cameraError && (
          <Button variant="outline" icon="refresh" fullWidth onClick={startCamera}>
            Try Camera Again
          </Button>
        )}
      </Modal>
    </Page>
  );
};

export default AttendancePage;
