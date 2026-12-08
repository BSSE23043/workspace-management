import React, { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  PermissionsAndroid,
  Platform,
  Image,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { WebView } from 'react-native-webview';
import { launchCamera } from 'react-native-image-picker';
import {
  fetchAttendanceStatus,
  checkInToShift,
  checkOutOfShiftWithSelfie,
} from '../../services/attendanceApi';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import HeaderBar from '../../components/common/HeaderBar';
import AppButton from '../../components/common/AppButton';
import AppInput from '../../components/common/AppInput';
import Icon from '../../components/common/Icon';
import { calculateHaversineDistance } from '../../utils/geofence';

const requestLocationPermission = async () => {
  if (Platform.OS !== 'android') {
    return true;
  }

  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  ]);

  return (
    result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
    PermissionsAndroid.RESULTS.GRANTED
  );
};

const getCurrentPosition = () =>
  new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });

const requestCameraPermission = async () => {
  if (Platform.OS !== 'android') {
    return true;
  }

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title: 'Camera Permission',
      message: 'Workspace Management needs access to your camera to capture a selfie for attendance verification.',
      buttonNeutral: 'Ask Me Later',
      buttonNegative: 'Cancel',
      buttonPositive: 'OK',
    }
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

const captureSelfie = () =>
  new Promise((resolve, reject) => {
    launchCamera(
      {
        mediaType: 'photo',
        cameraType: 'front',
        includeBase64: false,
        maxWidth: 1200,
        maxHeight: 1200,
      },
      (response) => {
        if (response.didCancel) {
          resolve({ cancelled: true });
          return;
        }
        if (response.errorCode) {
          reject(new Error(response.errorMessage || 'Unable to open camera.'));
          return;
        }
        const asset = response.assets && response.assets[0];
        if (asset && asset.uri) {
          resolve({ cancelled: false, uri: asset.uri });
        } else {
          reject(new Error('No image returned from camera.'));
        }
      }
    );
  });

const captureAttendancePhoto = async () => {
  const granted = await requestCameraPermission();
  if (!granted) {
    Alert.alert(
      'Camera Permission Required',
      'Camera access is required to capture a check-in photo. Please grant camera permission and try again.'
    );
    return null;
  }

  try {
    return await new Promise((resolve, reject) => {
      launchCamera(
        {
          mediaType: 'photo',
          cameraType: 'front',
          includeBase64: true,
          maxWidth: 1200,
          maxHeight: 1200,
          quality: 0.8,
        },
        (response) => {
          if (response.didCancel) {
            resolve(null);
            return;
          }
          if (response.errorCode) {
            reject(new Error(response.errorMessage || 'Unable to open camera.'));
            return;
          }
          const asset = response.assets && response.assets[0];
          if (asset?.uri && asset.base64) {
            resolve({ uri: asset.uri, base64: asset.base64 });
          } else {
            reject(new Error('The camera did not return a usable photo.'));
          }
        }
      );
    });
  } catch (error) {
    Alert.alert('Camera Error', error.message || 'Unable to capture a check-in photo.');
    return null;
  }
};

const buildMapHtml = ({
  officeLat,
  officeLon,
  allowedRadius,
  userLat,
  userLon,
  isInside,
}) => {
  const radius = Math.max(Number(allowedRadius) || 200, 1);
  const isUserInside = Boolean(isInside);
  const hasUser = userLat != null && userLon != null;

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
      html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; }
      body { background: #E2E8F0; }
      .leaflet-container { font-family: sans-serif; }
      .geo-marker { background: transparent; border: 0; }
      .geo-dot {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: 3px solid #FFFFFF;
        box-shadow: 0 1px 5px rgba(15, 23, 42, 0.55);
        box-sizing: border-box;
      }
      .company-dot { background: #2563EB; width: 24px; height: 24px; }
      .user-dot { background: ${isUserInside ? '#16A34A' : '#DC2626'}; width: 14px; height: 14px; border-width: 2px; }
      .map-tooltip {
        background: rgba(255, 255, 255, 0.95);
        border: 0;
        border-radius: 5px;
        box-shadow: 0 1px 4px rgba(15, 23, 42, 0.3);
        color: #0F172A;
        font-size: 10px;
        font-weight: 700;
        padding: 2px 6px;
      }
      .map-tooltip::before { display: none; }
      .map-legend {
        position: absolute;
        top: 10px;
        left: 10px;
        z-index: 1000;
        display: flex;
        align-items: center;
        gap: 6px;
        background: rgba(255, 255, 255, 0.94);
        border-radius: 7px;
        box-shadow: 0 1px 5px rgba(15, 23, 42, 0.28);
        color: #0F172A;
        font-size: 10px;
        font-weight: 600;
        padding: 5px 8px;
        pointer-events: none;
      }
      .legend-ring {
        width: 12px;
        height: 12px;
        border: 2px solid #2563EB;
        border-radius: 50%;
        background: rgba(37, 99, 235, 0.16);
        box-sizing: border-box;
      }
      .map-controls {
        position: absolute;
        top: 10px;
        right: 10px;
        z-index: 1000;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .map-btn {
        min-width: 72px;
        background: rgba(255, 255, 255, 0.96);
        border: 1px solid rgba(15, 23, 42, 0.16);
        border-radius: 7px;
        box-shadow: 0 1px 5px rgba(15, 23, 42, 0.28);
        color: #0F172A;
        font-family: sans-serif;
        font-size: 10px;
        font-weight: 700;
        padding: 7px 8px;
        text-align: center;
      }
      .map-btn:disabled { opacity: 0.45; }
      .map-btn:active { background: #E2E8F0; }
      .leaflet-control-attribution { font-size: 9px; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <div class="map-legend">
      <span class="legend-ring"></span>
      <span>${Math.round(radius)} m office geofence</span>
    </div>
    <div class="map-controls">
      <button type="button" id="center-office" class="map-btn">Office</button>
      <button type="button" id="center-user" class="map-btn">My location</button>
    </div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
      const office = [${Number(officeLat)}, ${Number(officeLon)}];
      const radius = ${radius};
      const user = ${hasUser ? `[${Number(userLat)}, ${Number(userLon)}]` : 'null'};
      const map = L.map('map', { zoomControl: false, attributionControl: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      L.circle(office, {
        radius,
        color: '#2563EB',
        weight: 2,
        fillColor: '#2563EB',
        fillOpacity: 0.14
      }).addTo(map);
      const companyIcon = L.divIcon({
        className: 'geo-marker',
        html: '<div class="geo-dot company-dot"></div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });
      L.marker(office, { icon: companyIcon, zIndexOffset: 500 })
        .addTo(map)
        .bindTooltip('Office', {
          permanent: true,
          direction: 'top',
          offset: [0, -12],
          className: 'map-tooltip'
        });
      if (user) {
        const userIcon = L.divIcon({
          className: 'geo-marker',
          html: '<div class="geo-dot user-dot"></div>',
          iconSize: [14, 14],
          iconAnchor: [7, 7]
        });
        L.marker(user, { icon: userIcon, zIndexOffset: 1000 })
          .addTo(map)
          .bindTooltip('You', {
            permanent: true,
            direction: 'bottom',
            offset: [0, 10],
            className: 'map-tooltip'
          });
      }
      const latOffset = radius / 111320;
      const lngOffset = radius / (111320 * Math.max(Math.cos((office[0] * Math.PI) / 180), 0.01));
      const bounds = L.latLngBounds(
        [office[0] - latOffset, office[1] - lngOffset],
        [office[0] + latOffset, office[1] + lngOffset]
      );
      if (user) bounds.extend(user);
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 17 });

      const notifyMapTouch = (active) => {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(active ? 'map-touch-start' : 'map-touch-end');
        }
      };
      const mapElement = document.getElementById('map');
      const handleMapTouch = (event) => notifyMapTouch(event.touches.length > 0);
      mapElement.addEventListener('touchstart', handleMapTouch, { passive: true });
      mapElement.addEventListener('touchend', handleMapTouch, { passive: true });
      mapElement.addEventListener('touchcancel', handleMapTouch, { passive: true });

      document.getElementById('center-office').addEventListener('click', () => {
        map.flyTo(office, 16, { duration: 0.5 });
      });
      const centerUserButton = document.getElementById('center-user');
      if (user) {
        centerUserButton.addEventListener('click', () => {
          map.flyTo(user, 17, { duration: 0.5 });
        });
      } else {
        centerUserButton.disabled = true;
      }
    </script>
  </body>
</html>`;
};

const recalculateLocation = (
  state,
  { officeLat, officeLon, allowedRadius, userLat, userLon }
) => {
  const nextOfficeLat = officeLat ?? state.officeLat;
  const nextOfficeLon = officeLon ?? state.officeLon;
  const nextRadius = allowedRadius ?? state.allowedRadius;
  const nextUserLat = userLat ?? state.userLat;
  const nextUserLon = userLon ?? state.userLon;

  if (
    nextOfficeLat == null ||
    nextOfficeLon == null ||
    nextUserLat == null ||
    nextUserLon == null
  ) {
    return {
      ...state,
      officeLat: nextOfficeLat,
      officeLon: nextOfficeLon,
      allowedRadius: nextRadius,
      userLat: nextUserLat,
      userLon: nextUserLon,
      distance: null,
      isInside: false,
    };
  }

  const distance = calculateHaversineDistance(
    nextUserLat,
    nextUserLon,
    nextOfficeLat,
    nextOfficeLon
  );

  return {
    ...state,
    officeLat: nextOfficeLat,
    officeLon: nextOfficeLon,
    allowedRadius: nextRadius,
    userLat: nextUserLat,
    userLon: nextUserLon,
    distance,
    isInside: nextRadius != null && distance <= nextRadius,
  };
};

// Syllabus Requirement: useReducer for GPS telemetry and check-in state
const gpsReducer = (state, action) => {
  switch (action.type) {
    case 'SET_GEOFENCE':
      return recalculateLocation(state, action.payload);
    case 'SET_LOCATION_REQUESTING':
      return {
        ...state,
        locationStatus: 'requesting',
        locationError: '',
      };
    case 'SET_LOCATION':
      return recalculateLocation(
        {
          ...state,
          locationStatus: 'ready',
          locationError: '',
          accuracy: action.payload.accuracy,
          lastRefreshed: new Date(),
        },
        {
          userLat: action.payload.latitude,
          userLon: action.payload.longitude,
        }
      );
    case 'SET_LOCATION_ERROR':
      return {
        ...state,
        locationStatus: 'error',
        locationError: action.payload,
        userLat: null,
        userLon: null,
        accuracy: null,
        distance: null,
        isInside: false,
        lastRefreshed: new Date(),
      };
    default:
      return state;
  }
};

const initialGPSState = {
  officeLat: null,
  officeLon: null,
  allowedRadius: null,
  userLat: null,
  userLon: null,
  accuracy: null,
  distance: null,
  isInside: false,
  locationStatus: 'idle',
  locationError: '',
  lastRefreshed: null,
};

export const AttendanceActionScreen = ({ navigation }) => {
  const { currentUser } = useAuth();
  const { getRolePalette } = useTheme();
  const palette = getRolePalette(currentUser?.role || 'EMPLOYEE');

  // useReducer hook for GPS telemetry
  const [gpsState, dispatch] = useReducer(gpsReducer, initialGPSState);

  // Punch status is NOT in Redux anymore — it comes from MySQL (company
  // geofence, shift window and today's punches) and refreshes on focus.
  const [status, setStatus] = useState(null);
  const [isStatusLoading, setIsStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [isPunching, setIsPunching] = useState(false);
  const [mapSize, setMapSize] = useState(null);
  const [isPageScrollEnabled, setIsPageScrollEnabled] = useState(true);

  // Selfie capture flow state:
  // 'none'    -> normal punch UI
  // 'prompt'  -> show selfie prompt (take selfie or cancel)
  // 'preview' -> show captured selfie preview (replace / mark attendance / cancel)
  const [selfieStep, setSelfieStep] = useState('none');
  const [selfieUri, setSelfieUri] = useState(null);

  // Manual location override (development/testing only — bypasses emulator GPS)
  const [manualLat, setManualLat] = useState('31.5204');
  const [manualLng, setManualLng] = useState('74.3587');
  const [showManualOverride, setShowManualOverride] = useState(false);

  const setManualLocation = () => {
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      Alert.alert('Invalid Location', 'Please enter valid latitude and longitude.');
      return;
    }
    dispatch({
      type: 'SET_LOCATION',
      payload: {
        latitude: lat,
        longitude: lng,
        accuracy: 5,
      },
    });
    setShowManualOverride(false);
    Alert.alert('Location Set', `Manual location set: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
  };

  const handleMapMessage = useCallback((event) => {
    const message = event.nativeEvent.data;
    if (message === 'map-touch-start') {
      setIsPageScrollEnabled(false);
    } else if (message === 'map-touch-end') {
      setIsPageScrollEnabled(true);
    }
  }, []);
  const [attendancePhoto, setAttendancePhoto] = useState(null);

  const loadStatus = useCallback(async () => {
    const email = currentUser?.email;
    if (!email) {
      setIsStatusLoading(false);
      return;
    }

    setIsStatusLoading(true);
    setStatusError('');
    try {
      const data = await fetchAttendanceStatus(email);
      setStatus(data);

      if (data?.company?.geofenceLat != null && data?.company?.geofenceLng != null) {
        dispatch({
          type: 'SET_GEOFENCE',
          payload: {
            officeLat: Number(data.company.geofenceLat),
            officeLon: Number(data.company.geofenceLng),
            allowedRadius: Number(data.company.geofenceRadiusM) || 200,
          },
        });
      }
    } catch (error) {
      setStatusError(error.message || 'Unable to load attendance status.');
    } finally {
      setIsStatusLoading(false);
    }
  }, [currentUser?.email]);

  const refreshLocation = useCallback(async () => {
    console.log("refreshLocation ran");

    dispatch({ type: 'SET_LOCATION_REQUESTING' });

    try {
      const granted = await requestLocationPermission();
      console.log("value of granted: " + granted);
      if (!granted) {
        dispatch({
          type: 'SET_LOCATION_ERROR',
          payload:
            'Precise location permission is required to mark attendance. Allow precise location access in your device settings.',
        });

        return false;
      }

      const position = await getCurrentPosition();
      dispatch({
        type: 'SET_LOCATION',
        payload: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        },
      });
      return true;
    } catch (error) {
      dispatch({
        type: 'SET_LOCATION_ERROR',
        payload:
          error?.message ||
          'Unable to read your current location. Enable GPS and try again.',
      });
      return false;
    }
  }, []);

  const loadAttendance = useCallback(() => {
    loadStatus();
    refreshLocation();
  }, [loadStatus, refreshLocation]);

  useEffect(() => {
    loadAttendance();
    const unsubscribe = navigation.addListener('focus', loadAttendance);
    return () => unsubscribe();
  }, [navigation, loadAttendance]);

  const todayRecord = status?.today || null;
  const isCheckedIn = Boolean(todayRecord?.checkInTime);
  const isCompleted = Boolean(todayRecord?.checkInTime && todayRecord?.checkOutTime);
  const locationReady = gpsState.locationStatus === 'ready' && gpsState.distance != null;

  // This user's own punch history (backend already filters by user, newest first)
  const myRecentLogs = (status?.logs || []).slice(0, 5);

  const mapHtml = useMemo(() => {
    if (gpsState.officeLat == null || gpsState.officeLon == null) {
      return '';
    }

    return buildMapHtml({
      officeLat: gpsState.officeLat,
      officeLon: gpsState.officeLon,
      allowedRadius: gpsState.allowedRadius,
      userLat: gpsState.userLat,
      userLon: gpsState.userLon,
      isInside: gpsState.isInside,
    });
  }, [
    gpsState.officeLat,
    gpsState.officeLon,
    gpsState.allowedRadius,
    gpsState.userLat,
    gpsState.userLon,
    gpsState.isInside,
  ]);

  const geofenceColor = locationReady
    ? gpsState.isInside
      ? '#16A34A'
      : '#DC2626'
    : '#D97706';
  const geofenceCardStyle = locationReady
    ? gpsState.isInside
      ? styles.geoCardInside
      : styles.geoCardOutside
    : styles.geoCardPending;
  const geofenceIcon = locationReady
    ? gpsState.isInside
      ? 'shield-checkmark'
      : 'alert-circle'
    : 'location';
  const geofenceTitle = locationReady
    ? gpsState.isInside
      ? `Geofence Perimeter Validated • Within ${gpsState.allowedRadius}m Limit`
      : 'Geofence Validation Failed • Outside Perimeter'
    : gpsState.locationStatus === 'error'
      ? 'Location Access Failed'
      : 'Waiting for GPS Location';

  const handleToggleShiftPunch = async () => {
    if (!locationReady) {
      Alert.alert(
        'Location Required',
        gpsState.locationError ||
          'Waiting for a valid GPS location. Refresh your location and try again.'
      );
      return;
    }

    if (!isCheckedIn && !attendancePhoto?.base64) {
      Alert.alert('Check-In Photo Required', 'Take a photo before checking in.');
      return;
    }

    if (!gpsState.isInside) {
      Alert.alert(
        'Punch Blocked (Out of Bounds)',
        `Your calculated distance is ${gpsState.distance}m, exceeding the ${gpsState.allowedRadius}m company geofence perimeter. Check-in/out is disabled.`,
        [{ text: 'OK' }]
      );
      return;
    }

    if (isCheckedIn) {
      setSelfieStep('prompt');
    } else {
      setSelfieUri(attendancePhoto.uri);
      setSelfieStep('preview');
    }
  };

  const handleSelfiePromptCancel = () => {
    setSelfieStep('none');
    setSelfieUri(null);
  };

  const handleTakeSelfie = async () => {
    const granted = await requestCameraPermission();
    if (!granted) {
      Alert.alert(
        'Camera Permission Required',
        'Camera access is required to capture a selfie for attendance verification. Please grant camera permission in your device settings and try again.'
      );
      return;
    }

    try {
      const result = await captureSelfie();
      if (result.cancelled) {
        return;
      }
      setSelfieUri(result.uri);
      setSelfieStep('preview');
    } catch (error) {
      Alert.alert('Camera Error', error.message || 'Unable to capture selfie.');
    }
  };

  const handleReplaceSelfie = async () => {
    if (!isCheckedIn) {
      const photo = await captureAttendancePhoto();
      if (photo) {
        setAttendancePhoto(photo);
        setSelfieUri(photo.uri);
      }
      return;
    }

    try {
      const result = await captureSelfie();
      if (result.cancelled) {
        return;
      }
      setSelfieUri(result.uri);
    } catch (error) {
      Alert.alert('Camera Error', error.message || 'Unable to capture selfie.');
    }
  };

  const handleCancelPreview = () => {
    if (isCheckedIn) {
      setSelfieStep('prompt');
      setSelfieUri(null);
    } else {
      setSelfieStep('none');
      setSelfieUri(attendancePhoto?.uri || null);
    }
  };

  const handleMarkAttendance = async () => {
    if (!selfieUri) {
      Alert.alert('Selfie Required', 'Please capture a selfie before marking attendance.');
      return;
    }

    const email = currentUser?.email;
    if (!email) {
      Alert.alert('Punch Failed', 'Your account is missing an email address.');
      return;
    }

    setIsPunching(true);
    try {
      const data = isCheckedIn
        ? await checkOutOfShiftWithSelfie({
            userEmail: email,
            latitude: gpsState.userLat,
            longitude: gpsState.userLon,
            selfieUri,
          })
        : await checkInToShift({
            userEmail: email,
            latitude: gpsState.userLat,
            longitude: gpsState.userLon,
            photoBase64: attendancePhoto.base64,
          });
      setStatus(data);
      setSelfieStep('none');
      setSelfieUri(null);
      if (!isCheckedIn) setAttendancePhoto(null);
      Alert.alert(
        isCheckedIn ? 'Check-Out Confirmed' : 'Check-In Confirmed',
        isCheckedIn
          ? 'You have successfully punched out with selfie verification.'
          : `You have successfully punched in with selfie verification within the ${gpsState.allowedRadius}m geofence.`
      );
    } catch (error) {
      Alert.alert(
        isCheckedIn ? 'Check-Out Failed' : 'Check-In Failed',
        error.message || 'Unable to record attendance right now.'
      );
    } finally {
      setIsPunching(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Check-In & Check-Out"
        subtitle="GPS Haversine Telemetry"
        showBack
        navigation={navigation}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEnabled={isPageScrollEnabled}
        nestedScrollEnabled
      >
        <View
          style={styles.mapCard}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setMapSize({ width, height });
          }}
        >
          {mapHtml && mapSize && mapSize.width > 0 ? (
            <WebView
              style={[styles.map, { width: mapSize.width, height: mapSize.height }]}
              originWhitelist={['*']}
              source={{ html: mapHtml }}
              javaScriptEnabled
              domStorageEnabled
              scrollEnabled={false}
              nestedScrollEnabled
              onMessage={handleMapMessage}
              mixedContentMode="never"
              setSupportMultipleWindows={false}
              androidLayerType="hardware"
            />
          ) : (
            <View style={styles.mapPlaceholder}>
              <Icon name="location" size={26} color={palette.primary} />
              <Text style={[styles.mapPlaceholderText, { color: palette.textSecondary }]}>
                Waiting for company location…
              </Text>
            </View>
          )}

          <View style={styles.mapOverlay} pointerEvents="none">
            <Text style={styles.mapOverlayTitle}>Your Location</Text>
            <Text style={styles.mapOverlayText}>
              {gpsState.userLat != null
                ? `${gpsState.userLat.toFixed(5)}, ${gpsState.userLon.toFixed(5)}`
                : 'Waiting for GPS…'}
            </Text>
            <Text style={[styles.mapOverlayText, { color: geofenceColor }]}>
              {gpsState.distance != null
                ? `${gpsState.distance}m from company`
                : 'Distance unavailable'}
            </Text>
          </View>
        </View>

        <View style={[styles.geofenceCard, geofenceCardStyle]}>
          <View style={styles.geoHeaderRow}>
            <View style={styles.geoTitleRow}>
              <Icon name={geofenceIcon} size={18} color={geofenceColor} />
              <Text style={[styles.geoTitle, { color: geofenceColor }]}>{geofenceTitle}</Text>
            </View>
          </View>

          {!locationReady ? (
            <Text style={styles.geoMessage}>
              {gpsState.locationError ||
                'Allow location access and wait for a valid GPS fix before marking attendance.'}
            </Text>
          ) : null}

          <View style={styles.telemetryGrid}>
            <View style={styles.tItem}>
              <Text style={styles.tLabel}>Radial Distance:</Text>
              <Text style={[styles.tVal, { color: geofenceColor }]}>
                {gpsState.distance != null ? `${gpsState.distance}m` : '—'}
              </Text>
            </View>
            <View style={styles.tItem}>
              <Text style={styles.tLabel}>Allowed Radius:</Text>
              <Text style={styles.tVal}>
                {gpsState.allowedRadius != null ? `${gpsState.allowedRadius}m` : '—'}
              </Text>
            </View>
            <View style={styles.tItem}>
              <Text style={styles.tLabel}>GPS Accuracy:</Text>
              <Text style={styles.tVal}>
                {gpsState.accuracy != null ? `±${Math.round(gpsState.accuracy)}m` : '—'}
              </Text>
            </View>
            <View style={styles.tItem}>
              <Text style={styles.tLabel}>Your Coordinates:</Text>
              <Text style={styles.tVal}>
                {gpsState.userLat != null
                  ? `${gpsState.userLat.toFixed(4)}, ${gpsState.userLon.toFixed(4)}`
                  : '—'}
              </Text>
            </View>
          </View>
        </View>

        {/* Shift Window & Today's Punches */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <View style={styles.shiftRow}>
            <Icon name="time" size={16} color={palette.primary} />
            <Text style={[styles.shiftText, { color: palette.textPrimary }]}>
              Shift Window:{' '}
              {status?.schedule
                ? `${status.schedule.startTime} – ${status.schedule.endTime}`
                : status
                  ? 'Not configured'
                  : '—'}
            </Text>
          </View>
          {status?.schedule ? (
            <Text style={[styles.logSub, { marginTop: 6 }]}>
              Check-in: {status.schedule.checkInWindowStart}–{status.schedule.checkInWindowEnd}
              {' • '}
              Check-out: {status.schedule.checkOutWindowStart}–{status.schedule.checkOutWindowEnd}
            </Text>
          ) : null}

          {isStatusLoading && !status ? (
            <Text style={[styles.logSub, { marginTop: 6 }]}>Syncing attendance…</Text>
          ) : (
            <Text style={[styles.logSub, { marginTop: 6 }]}>
              {todayRecord
                ? `Today: In ${todayRecord.checkInTime || '—'} • Out ${todayRecord.checkOutTime || '—'}`
                : 'No punch recorded today.'}
            </Text>
          )}

          {statusError ? (
            <>
              <Text style={[styles.errorText, { marginTop: 8 }]}>{statusError}</Text>
              <AppButton
                title="Retry"
                variant="secondary"
                size="md"
                icon="refresh"
                fullWidth
                style={{ marginTop: 10 }}
                onPress={loadAttendance}
              />
            </>
          ) : null}
        </View>

        {!isCheckedIn && !isCompleted ? (
          <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
              Check-In Photo
            </Text>
            <Text style={[styles.logSub, { marginBottom: 10 }]}>
              A photo is required with check-in and can be reviewed by HR with your attendance record.
            </Text>
            {attendancePhoto ? (
              <Image
                source={{ uri: attendancePhoto.uri }}
                style={styles.attendancePhoto}
                resizeMode="cover"
              />
            ) : null}
            <AppButton
              title={attendancePhoto ? 'Retake Check-In Photo' : 'Take Check-In Photo'}
              variant="secondary"
              size="md"
              icon="camera"
              fullWidth
              onPress={async () => {
                const photo = await captureAttendancePhoto();
                if (photo) setAttendancePhoto(photo);
              }}
            />
          </View>
        ) : null}

        {/* Primary Punch Action Button */}
        <AppButton
          title={
            isCompleted
              ? 'Attendance Completed for Today'
              : isCheckedIn
                ? 'Check Out of Current Shift'
                : 'Check In to Current Shift'
          }
          variant={isCompleted ? 'soft' : isCheckedIn ? 'danger' : 'primary'}
          size="lg"
          icon={isCompleted ? 'checkmark-circle' : 'time'}
          loading={isPunching}
          disabled={
            isStatusLoading ||
            Boolean(statusError) ||
            isCompleted ||
            !locationReady ||
            !gpsState.isInside ||
            (!isCheckedIn && !attendancePhoto?.base64)
          }
          fullWidth
          style={{ marginBottom: 10 }}
          onPress={handleToggleShiftPunch}
        />

        {/* Force GPS Refresh Button */}
        <AppButton
          title="Force GPS Refresh"
          variant="secondary"
          size="md"
          icon="refresh"
          fullWidth
          style={{ marginBottom: 16 }}
          onPress={async () => {
            const refreshed = await refreshLocation();
            Alert.alert(
              refreshed ? 'Location Updated' : 'Location Unavailable',
              refreshed
                ? 'Your GPS location has been refreshed successfully.'
                : 'Allow location access, enable GPS, and try again.'
            );
          }}
        />

        {currentUser?.role === 'MANAGER' && (
          <>
            {/* Manual location remains available on the Manager attendance screen. */}
            <AppButton
              title={showManualOverride ? 'Hide Manual Location' : 'Set Manual Location'}
              variant="outline"
              size="md"
              icon="location"
              fullWidth
              style={{ marginBottom: 10 }}
              onPress={() => setShowManualOverride(!showManualOverride)}
            />
            {showManualOverride && (
              <View style={styles.manualOverrideCard}>
                <Text style={styles.manualOverrideTitle}>Manual Location Override</Text>
                <View style={styles.manualOverrideRow}>
                  <Text style={styles.manualOverrideLabel}>Latitude:</Text>
                  <AppInput
                    value={manualLat}
                    onChangeText={setManualLat}
                    keyboardType="numeric"
                    placeholder="31.5204"
                    style={{ flex: 1 }}
                  />
                </View>
                <View style={styles.manualOverrideRow}>
                  <Text style={styles.manualOverrideLabel}>Longitude:</Text>
                  <AppInput
                    value={manualLng}
                    onChangeText={setManualLng}
                    keyboardType="numeric"
                    placeholder="74.3587"
                    style={{ flex: 1 }}
                  />
                </View>
                <AppButton
                  title="Apply Location"
                  variant="primary"
                  size="md"
                  icon="checkmark-circle"
                  onPress={setManualLocation}
                  fullWidth
                  style={{ marginTop: 10 }}
                />
              </View>
            )}
          </>
        )}

        {/* Selfie Prompt Overlay — shown when inside geofence, awaiting selfie decision */}
        {selfieStep === 'prompt' && (
          <View style={styles.selfieOverlay}>
            <View style={styles.selfieCard}>
              <Icon name="camera" size={32} color={palette.primary} />
              <Text style={styles.selfieTitle}>Take a Selfie</Text>
              <Text style={styles.selfieMessage}>
                You are within the office geofence. Please capture a selfie to verify your presence before marking attendance.
              </Text>
              <View style={styles.selfieButtonRow}>
                <AppButton
                  title="Cancel"
                  variant="secondary"
                  size="md"
                  icon="x"
                  onPress={handleSelfiePromptCancel}
                  fullWidth={false}
                  style={{ flex: 1, marginRight: 8 }}
                />
                <AppButton
                  title="Take Selfie"
                  variant="primary"
                  size="md"
                  icon="camera"
                  onPress={handleTakeSelfie}
                  fullWidth={false}
                  style={{ flex: 1, marginLeft: 8 }}
                />
              </View>
            </View>
          </View>
        )}

        {/* Selfie Preview Overlay — shown after capturing a selfie, before final punch */}
        {selfieStep === 'preview' && (
          <View style={styles.selfieOverlay}>
            <View style={styles.selfieCard}>
              <Icon name="camera" size={32} color={palette.primary} />
              <Text style={styles.selfieTitle}>Your Selfie</Text>
              <Text style={styles.selfieMessage}>
                Review your selfie. You can replace it or proceed to mark attendance.
              </Text>
              <View style={styles.selfiePreviewContainer}>
                {selfieUri && (
                  <Image
                    source={{ uri: selfieUri }}
                    style={styles.selfiePreviewImage}
                  />
                )}
              </View>
              <View style={styles.selfieButtonRow}>
                <AppButton
                  title="Cancel"
                  variant="secondary"
                  size="md"
                  icon="x"
                  onPress={handleCancelPreview}
                  fullWidth={false}
                  style={{ flex: 1, marginRight: 8 }}
                />
                <AppButton
                  title="Replace"
                  variant="outline"
                  size="md"
                  icon="refresh"
                  onPress={handleReplaceSelfie}
                  fullWidth={false}
                  style={{ flex: 1, marginHorizontal: 4 }}
                />
                <AppButton
                  title="Mark Attendance"
                  variant="success"
                  size="md"
                  icon="checkmark-circle"
                  loading={isPunching}
                  onPress={handleMarkAttendance}
                  fullWidth={false}
                  style={{ flex: 1, marginHorizontal: 4 }}
                />
              </View>
            </View>
          </View>
        )}

        {/* Recent Punch Logs — real punches from the backend */}
        <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
          Recent Punch Logs
        </Text>
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          {myRecentLogs.length === 0 ? (
            <Text style={[styles.logSub, { color: palette.textSecondary }]}>
              No punches yet — use the Check In button above.
            </Text>
          ) : (
            myRecentLogs.map((log, idx) => (
              <View key={log.id}>
                {idx > 0 && <View style={styles.logDivider} />}
                <View style={styles.logRow}>
                  <Icon
                    name="checkmark-circle"
                    size={16}
                    color={
                      log.status === 'PRESENT' || log.status === 'CORRECTED_PRESENT'
                        ? '#16A34A'
                        : '#D97706'
                    }
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.logTitle, { color: palette.textPrimary }]}>
                      {log.date} • Check-In {log.checkInTime || '—'}
                      {log.checkOutTime ? ` • Out ${log.checkOutTime}` : ''}
                    </Text>
                    <Text style={styles.logSub}>
                      {log.distanceMeters > 0 ? `Radial: ${log.distanceMeters}m` : 'Manual Entry'}
                      {log.isGeofenceVerified ? ' • Geofence Verified' : ''}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  mapCard: {
    height: 230,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    marginBottom: 14,
  },
  map: {
    backgroundColor: '#E2E8F0',
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  mapPlaceholderText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  mapOverlay: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  mapOverlayTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  mapOverlayText: {
    color: '#E2E8F0',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
  },
  attendancePhoto: {
    width: '100%',
    height: 190,
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: '#E2E8F0',
  },
  simButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  geofenceCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 14,
    marginBottom: 16,
  },
  geoCardInside: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  geoCardOutside: {
    backgroundColor: '#FEF2F2',
    borderColor: '#F87171',
  },
  geoCardPending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  geoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  geoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  geoTitle: {
    fontSize: 12,
    fontWeight: '800',
    flexShrink: 1,
  },
  geoMessage: {
    fontSize: 11,
    color: '#92400E',
    fontWeight: '600',
    marginBottom: 10,
  },
  telemetryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  tItem: {
    width: '50%',
  },
  tLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  tVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 1,
  },
  shiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shiftText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  logSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  errorText: {
    fontSize: 11,
    color: '#DC2626',
    fontWeight: '600',
  },
  logDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 8,
  },

  /* Manual location override styles */
  manualOverrideCard: {
    backgroundColor: '#FFF9C4',
    borderWidth: 1,
    borderColor: '#FBC02D',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
  },
  manualOverrideTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#856404',
    marginBottom: 12,
    textAlign: 'center',
  },
  manualOverrideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  manualOverrideLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#856404',
    width: 70,
  },

  /* Selfie capture overlay styles (hardcoded colors — StyleSheet.create is
     module-level; palette values are passed inline in JSX where needed) */
  selfieOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  selfieCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 20,
    width: '88%',
    maxWidth: 340,
    alignItems: 'center',
  },
  selfieTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 8,
    marginBottom: 8,
    textAlign: 'center',
  },
  selfieMessage: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 20,
  },
  selfieButtonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  selfiePreviewContainer: {
    width: 200,
    height: 200,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4338CA',
    backgroundColor: '#F8FAFC',
    marginTop: 10,
    marginBottom: 16,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  selfiePreviewImage: {
    width: '100%',
    height: '100%',
  },
});

export default AttendanceActionScreen;
