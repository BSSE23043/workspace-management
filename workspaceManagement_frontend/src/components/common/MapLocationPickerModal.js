import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import AppButton from './AppButton';
import ChipButton from './ChipButton';
import IconButton from './IconButton';
import Icon from './Icon';

// Full-screen Google Maps picker used by the Company Admin to set the real
// main-campus geofence centre. The admin can tap the map, tap a named place
// (POI), drag the pin, or jump to the device's current GPS fix. The geofence
// radius is drawn to scale so the perimeter can be checked visually.

// Wide view of Pakistan, used only when no valid coordinate has been saved yet.
const FALLBACK_REGION = {
  latitude: 30.3753,
  longitude: 69.3451,
  latitudeDelta: 9,
  longitudeDelta: 9,
};
const CLOSE_DELTA = 0.006; // roughly a campus-sized view
const GPS_TIMEOUT_MS = 15000;

const MAP_TYPES = [
  { key: 'standard', label: 'Map' },
  { key: 'satellite', label: 'Satellite' },
  { key: 'hybrid', label: 'Hybrid' },
];

export const isValidCoordinate = c =>
  Boolean(c) &&
  Number.isFinite(c.latitude) &&
  Number.isFinite(c.longitude) &&
  Math.abs(c.latitude) <= 90 &&
  Math.abs(c.longitude) <= 180;

const round6 = n => Math.round(n * 1e6) / 1e6;

const formatAddress = address => {
  if (!address) {
    return '';
  }
  const street = [address.subThoroughfare, address.thoroughfare]
    .filter(Boolean)
    .join(' ');
  return [
    address.name !== street ? address.name : null,
    street,
    address.subLocality,
    address.locality,
    address.administrativeArea,
    address.country,
  ]
    .filter(Boolean)
    .filter((part, i, all) => all.indexOf(part) === i)
    .join(', ');
};

const requestLocationPermission = async () => {
  if (Platform.OS !== 'android') {
    return true;
  }
  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  ]);
  return Object.values(result).some(
    r => r === PermissionsAndroid.RESULTS.GRANTED,
  );
};

const MapLocationPickerModal = ({
  visible,
  initialCoordinate,
  radiusMeters,
  campusName,
  palette,
  onCancel,
  onConfirm,
}) => {
  const mapRef = useRef(null);
  const gpsTimeoutRef = useRef(null);
  const geocodeRequestRef = useRef(0);

  const [pin, setPin] = useState(null);
  const [radiusText, setRadiusText] = useState('200');
  const [mapType, setMapType] = useState('standard');
  const [address, setAddress] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [showsUserLocation, setShowsUserLocation] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const radius = parseInt(radiusText, 10);
  const radiusIsValid = Number.isFinite(radius) && radius >= 10 && radius <= 5000;

  // Reset the picker state every time it opens.
  useEffect(() => {
    if (!visible) {
      return;
    }
    setPin(isValidCoordinate(initialCoordinate) ? initialCoordinate : null);
    setRadiusText(String(radiusMeters || 200));
    setPlaceName('');
    setAddress('');
    setIsLocating(false);
  }, [visible, initialCoordinate, radiusMeters]);

  useEffect(() => () => clearTimeout(gpsTimeoutRef.current), []);

  // Reverse-geocode the pin (Android's native Geocoder, no extra API needed).
  useEffect(() => {
    if (!visible || !pin || !mapRef.current) {
      return;
    }
    const requestId = ++geocodeRequestRef.current;
    setIsGeocoding(true);
    mapRef.current
      .addressForCoordinate(pin)
      .then(result => {
        if (requestId === geocodeRequestRef.current) {
          setAddress(formatAddress(result));
        }
      })
      .catch(() => {
        if (requestId === geocodeRequestRef.current) {
          setAddress('');
        }
      })
      .finally(() => {
        if (requestId === geocodeRequestRef.current) {
          setIsGeocoding(false);
        }
      });
  }, [pin, visible]);

  const movePin = useCallback((coordinate, { animate = false, name = '' } = {}) => {
    const next = {
      latitude: round6(coordinate.latitude),
      longitude: round6(coordinate.longitude),
    };
    setPin(next);
    setPlaceName(name);
    if (animate && mapRef.current) {
      mapRef.current.animateToRegion(
        { ...next, latitudeDelta: CLOSE_DELTA, longitudeDelta: CLOSE_DELTA },
        600,
      );
    }
  }, []);

  const handleUseMyLocation = async () => {
    const granted = await requestLocationPermission();
    if (!granted) {
      Alert.alert(
        'Location Permission Needed',
        'Allow location access to drop the pin at your current position.',
      );
      return;
    }
    setShowsUserLocation(true);
    setIsLocating(true);
    clearTimeout(gpsTimeoutRef.current);
    gpsTimeoutRef.current = setTimeout(() => {
      setIsLocating(false);
      Alert.alert(
        'No GPS Fix Yet',
        'Could not get your location. Make sure location (GPS) is turned on, then try again.',
      );
    }, GPS_TIMEOUT_MS);
  };

  const handleUserLocationChange = event => {
    const coordinate = event.nativeEvent.coordinate;
    if (!isLocating || !coordinate) {
      return;
    }
    clearTimeout(gpsTimeoutRef.current);
    setIsLocating(false);
    movePin(coordinate, { animate: true });
  };

  const handleConfirm = () => {
    if (!pin) {
      Alert.alert('No Location Selected', 'Tap the map to drop the campus pin first.');
      return;
    }
    if (!radiusIsValid) {
      Alert.alert('Invalid Radius', 'Geofence radius must be between 10 and 5000 meters.');
      return;
    }
    onConfirm({
      latitude: pin.latitude,
      longitude: pin.longitude,
      radiusMeters: radius,
      address,
      placeName,
    });
  };

  const initialRegion = isValidCoordinate(initialCoordinate)
    ? { ...initialCoordinate, latitudeDelta: CLOSE_DELTA, longitudeDelta: CLOSE_DELTA }
    : FALLBACK_REGION;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <SafeAreaView style={[styles.container, { backgroundColor: palette.surface }]}>
        <View style={[styles.header, { borderColor: palette.cardBorder }]}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              Pick Main Campus Location
            </Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              Tap the map or a place, drag the pin, or use your current location
            </Text>
          </View>
          <IconButton
            icon="close"
            size={22}
            color={palette.textSecondary}
            onPress={onCancel}
            accessibilityLabel="Close map picker"
          />
        </View>

        <View style={styles.mapWrap}>
          {visible && (
            <MapView
              ref={mapRef}
              provider={PROVIDER_GOOGLE}
              style={StyleSheet.absoluteFill}
              initialRegion={initialRegion}
              mapType={mapType}
              showsUserLocation={showsUserLocation}
              showsMyLocationButton={false}
              showsCompass
              toolbarEnabled={false}
              onPress={e => movePin(e.nativeEvent.coordinate)}
              onPoiClick={e =>
                movePin(e.nativeEvent.coordinate, { name: e.nativeEvent.name })
              }
              onUserLocationChange={handleUserLocationChange}
            >
              {pin && (
                <>
                  <Circle
                    center={pin}
                    radius={radiusIsValid ? radius : 0}
                    strokeColor="#2563EB"
                    strokeWidth={2}
                    fillColor="rgba(37, 99, 235, 0.15)"
                  />
                  <Marker
                    coordinate={pin}
                    draggable
                    title={campusName || 'Main Campus'}
                    onDragEnd={e => movePin(e.nativeEvent.coordinate)}
                  />
                </>
              )}
            </MapView>
          )}

          <View style={styles.mapTypeRow}>
            {MAP_TYPES.map(t => (
              <ChipButton
                key={t.key}
                label={t.label}
                selected={mapType === t.key}
                unselectedStyle={styles.mapTypeChip}
                onPress={() => setMapType(t.key)}
              />
            ))}
          </View>

          {!pin && (
            <View style={styles.hintBadge}>
              <Text style={styles.hintText}>Tap anywhere to drop the campus pin</Text>
            </View>
          )}
        </View>

        <View style={[styles.footer, { borderColor: palette.cardBorder }]}>
          <View
            style={[
              styles.coordBanner,
              { backgroundColor: palette.background, borderColor: palette.cardBorder },
            ]}
          >
            <View style={styles.coordCol}>
              <Text style={styles.coordLabel}>LATITUDE</Text>
              <Text style={[styles.coordVal, { color: palette.primary }]}>
                {pin ? pin.latitude.toFixed(6) : '—'}
              </Text>
            </View>
            <View style={styles.coordCol}>
              <Text style={styles.coordLabel}>LONGITUDE</Text>
              <Text style={[styles.coordVal, { color: palette.primary }]}>
                {pin ? pin.longitude.toFixed(6) : '—'}
              </Text>
            </View>
            <View style={styles.coordCol}>
              <Text style={styles.coordLabel}>RADIUS (m)</Text>
              <TextInput
                value={radiusText}
                onChangeText={setRadiusText}
                keyboardType="number-pad"
                maxLength={4}
                style={[
                  styles.radiusInput,
                  {
                    color: radiusIsValid ? palette.primary : '#DC2626',
                    borderColor: radiusIsValid ? palette.cardBorder : '#DC2626',
                  },
                ]}
                accessibilityLabel="Geofence radius in meters"
              />
            </View>
          </View>

          <View style={styles.addressRow}>
            <Icon name="location" size={14} color={palette.textSecondary} />
            {isGeocoding ? (
              <ActivityIndicator size="small" color={palette.primary} style={styles.addressSpinner} />
            ) : (
              <Text
                style={[styles.addressText, { color: palette.textSecondary }]}
                numberOfLines={2}
              >
                {placeName ? `${placeName} — ` : ''}
                {address || (pin ? 'Address not available for this point' : 'No location selected')}
              </Text>
            )}
          </View>

          <View style={styles.actionRow}>
            <AppButton
              title={isLocating ? 'Locating…' : 'Use My Location'}
              variant="outline"
              size="md"
              icon="location"
              loading={isLocating}
              disabled={isLocating}
              style={styles.actionButton}
              onPress={handleUseMyLocation}
            />
            <AppButton
              title="Use This Location"
              variant="primary"
              size="md"
              icon="checkmark-circle"
              disabled={!pin}
              style={styles.actionButton}
              onPress={handleConfirm}
            />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerText: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  mapWrap: {
    flex: 1,
    backgroundColor: '#E2E8F0',
  },
  mapTypeRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    gap: 6,
  },
  mapTypeChip: {
    backgroundColor: '#FFFFFF',
  },
  hintBadge: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  hintText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  coordBanner: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 10,
  },
  coordCol: {
    alignItems: 'center',
  },
  coordLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  coordVal: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  radiusInput: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
    minWidth: 56,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 6,
    textAlign: 'center',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    marginBottom: 10,
  },
  addressSpinner: {
    marginLeft: 4,
  },
  addressText: {
    flex: 1,
    fontSize: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
});

export default MapLocationPickerModal;
