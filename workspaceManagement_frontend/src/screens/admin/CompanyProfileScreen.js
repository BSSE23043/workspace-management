import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useTheme } from '../../hooks/useTheme';
import { useAuth } from '../../context/AuthContext';
import { loadCompanyProfile, saveCompanyProfile } from '../../services/companyService';
import HeaderBar from '../../components/common/HeaderBar';
import AppInput from '../../components/common/AppInput';
import AppButton from '../../components/common/AppButton';
import ChipButton from '../../components/common/ChipButton';
import CardButton from '../../components/common/CardButton';
import Icon from '../../components/common/Icon';
import MapLocationPickerModal, {
  isValidCoordinate,
} from '../../components/common/MapLocationPickerModal';

const ALL_DAYS = [
  { key: 'M', label: 'Mon' },
  { key: 'T1', label: 'Tue' },
  { key: 'W', label: 'Wed' },
  { key: 'T2', label: 'Thu' },
  { key: 'F', label: 'Fri' },
  { key: 'S1', label: 'Sat' },
  { key: 'S2', label: 'Sun' },
];

export const CompanyProfileScreen = ({ navigation }) => {
  const { getRolePalette, isDark } = useTheme();
  const { currentUser } = useAuth();
  const palette = getRolePalette('ADMIN');

  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [mainCampus, setMainCampus] = useState('');
  const [timezone, setTimezone] = useState('');
  const [workingDays, setWorkingDays] = useState(['M', 'T1', 'W', 'T2', 'F']);
  const [shiftStartTime, setShiftStartTime] = useState('09:00');
  const [shiftEndTime, setShiftEndTime] = useState('17:00');
  const [checkInWindowStart, setCheckInWindowStart] = useState('09:00');
  const [checkInWindowEnd, setCheckInWindowEnd] = useState('10:00');
  const [checkOutWindowStart, setCheckOutWindowStart] = useState('17:00');
  const [checkOutWindowEnd, setCheckOutWindowEnd] = useState('18:00');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radius, setRadius] = useState('');

  const [workingDaysPerMonth, setWorkingDaysPerMonth] = useState('22');
  const [absenceDeduction, setAbsenceDeduction] = useState('5000');
  const [isProfileLoaded, setIsProfileLoaded] = useState(false);
  const [pickedAddress, setPickedAddress] = useState('');

  // Parsed geofence centre (null while the inputs don't hold a real coordinate)
  const campusCoordinate = useMemo(() => {
    const c = { latitude: parseFloat(latitude), longitude: parseFloat(longitude) };
    return isValidCoordinate(c) ? c : null;
  }, [latitude, longitude]);
  const radiusMeters = parseInt(radius, 10) || 200;

  // Load the company profile from the MySQL backend once on mount
  useEffect(() => {
    setIsProfileLoaded(false);
    (async () => {
      try {
        const company = await loadCompanyProfile(currentUser?.companyId);
        setName(company.name || '');
        setMainCampus(company.mainCampus || '');
        setTimezone(company.timezone || '');
        if (Array.isArray(company.workingDays) && company.workingDays.length > 0) {
          setWorkingDays(company.workingDays);
        }
        setLatitude(String(company.latitude));
        setLongitude(String(company.longitude));
        setRadius(String(company.geofenceRadiusMeters));
        setWorkingDaysPerMonth(String(company.standardWorkingDaysPerMonth || 22));
        setAbsenceDeduction(String(company.defaultAbsenceDeduction || 5000));
        setShiftStartTime(company.shiftStartTime || '09:00');
        setShiftEndTime(company.shiftEndTime || '17:00');
        setCheckInWindowStart(company.checkInWindowStart || '09:00');
        setCheckInWindowEnd(company.checkInWindowEnd || '10:00');
        setCheckOutWindowStart(company.checkOutWindowStart || '17:00');
        setCheckOutWindowEnd(company.checkOutWindowEnd || '18:00');
        setIsProfileLoaded(true);
      } catch (error) {
        Alert.alert('Profile Load Failed', error.message || 'Could not load company settings.');
      }
      setLatitude(company.latitude != null ? String(company.latitude) : '');
      setLongitude(company.longitude != null ? String(company.longitude) : '');
      setRadius(String(company.geofenceRadiusMeters || 200));
      setWorkingDaysPerMonth(String(company.standardWorkingDaysPerMonth || 22));
      setAbsenceDeduction(String(company.defaultAbsenceDeduction || 5000));
    })();
  }, [currentUser?.companyId]);

  const toggleDay = (dayKey) => {
    if (workingDays.includes(dayKey)) {
      setWorkingDays(workingDays.filter((d) => d !== dayKey));
    } else {
      setWorkingDays([...workingDays, dayKey]);
    }
  };

  const handleMapConfirm = picked => {
    setLatitude(picked.latitude.toFixed(6));
    setLongitude(picked.longitude.toFixed(6));
    setRadius(String(picked.radiusMeters));
    setPickedAddress(picked.address);
    if (!mainCampus.trim() && (picked.placeName || picked.address)) {
      setMainCampus(picked.placeName || picked.address);
    }
    setMapModalVisible(false);
  };

  const handleSave = async () => {
    if (!isProfileLoaded) {
      Alert.alert('Profile Not Loaded', 'Load company settings before saving changes.');
      return;
    }

    if (!campusCoordinate) {
      Alert.alert(
        'Campus Location Missing',
        'Pick the main campus on the map (or enter a valid latitude between -90 and 90 and longitude between -180 and 180) before saving.'
      );
      return;
    }
    const payload = {
      name: name.trim(),
      mainCampus: mainCampus.trim(),
      timezone: timezone.trim(),
      workingDays,
      latitude: campusCoordinate.latitude,
      longitude: campusCoordinate.longitude,
      geofenceRadiusMeters: radiusMeters,
      standardWorkingDaysPerMonth: parseInt(workingDaysPerMonth, 10) || 22,
      defaultAbsenceDeduction: parseInt(absenceDeduction, 10) || 5000,
      shiftStartTime,
      shiftEndTime,
      checkInWindowStart,
      checkInWindowEnd,
      checkOutWindowStart,
      checkOutWindowEnd,
    };
    try {
      await saveCompanyProfile(currentUser?.companyId, payload);
      Alert.alert(
        'Configuration Saved',
        'Company profile and main campus geofence policy updated.'
      );
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err.message || 'Could not save company profile to database.'
      );
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="Company Profile & Geofence Policy"
        showBack
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Company Profile Card */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Company Profile & Operational Schedule
          </Text>
          <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
            Base identity and business operating cycle
          </Text>

          <AppInput
            label="Company Name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Your Company Name"
          />

          <AppInput
            label="System Operating Timezone"
            value={timezone}
            onChangeText={setTimezone}
            placeholder="Asia/Karachi (GMT+05:00)"
          />

          {/* Active Working Days row with flexWrap: 'wrap' */}
          <Text style={[styles.inputLabel, { color: palette.textPrimary }]}>
            Active Working Days (Shift Schedule)
          </Text>
          <View style={styles.daysRow}>
            {ALL_DAYS.map((d) => {
              const active = workingDays.includes(d.key);
              return (
                <ChipButton
                  key={d.key}
                  label={d.label}
                  variant="day"
                  selected={active}
                  unselectedStyle={{ backgroundColor: palette.inputBackground }}
                  onPress={() => toggleDay(d.key)}
                />
              );
            })}
          </View>

          <Text style={[styles.inputLabel, { color: palette.textPrimary, marginTop: 16 }]}>
            Shift and Attendance Punch Windows (24-hour time)
          </Text>
          <View style={styles.coordsRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <AppInput
                label="Shift Start (HH:mm)"
                value={shiftStartTime}
                onChangeText={setShiftStartTime}
                placeholder="09:00"
                maxLength={5}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppInput
                label="Shift End (HH:mm)"
                value={shiftEndTime}
                onChangeText={setShiftEndTime}
                placeholder="17:00"
                maxLength={5}
              />
            </View>
          </View>
          <View style={styles.coordsRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <AppInput
                label="Check-In Opens"
                value={checkInWindowStart}
                onChangeText={setCheckInWindowStart}
                placeholder="09:00"
                maxLength={5}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppInput
                label="Check-In Closes"
                value={checkInWindowEnd}
                onChangeText={setCheckInWindowEnd}
                placeholder="10:00"
                maxLength={5}
              />
            </View>
          </View>
          <View style={styles.coordsRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <AppInput
                label="Check-Out Opens"
                value={checkOutWindowStart}
                onChangeText={setCheckOutWindowStart}
                placeholder="17:00"
                maxLength={5}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppInput
                label="Check-Out Closes"
                value={checkOutWindowEnd}
                onChangeText={setCheckOutWindowEnd}
                placeholder="18:00"
                maxLength={5}
              />
            </View>
          </View>
        </View>

        {/* Main Campus Location & Geofence Perimeter */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Main Campus Location & Geofence Perimeter
          </Text>
          <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
            Single headquarters location & geofence radius configuration
          </Text>

          <AppInput
            label="Main Campus Name / Location"
            value={mainCampus}
            onChangeText={setMainCampus}
            placeholder="e.g. Main Campus — Lahore HQ"
          />

          {/* Live Google Maps preview of the saved/selected geofence (lite mode = static, cheap) */}
          <CardButton
            style={styles.mapContainer}
            onPress={() => setMapModalVisible(true)}
            activeOpacity={0.9}
            accessibilityLabel="Open Google Maps location picker"
          >
            {campusCoordinate ? (
              <MapView
                key={`${campusCoordinate.latitude},${campusCoordinate.longitude},${radiusMeters}`}
                provider={PROVIDER_GOOGLE}
                liteMode
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                initialRegion={{
                  ...campusCoordinate,
                  latitudeDelta: Math.max(0.004, (radiusMeters / 111000) * 3),
                  longitudeDelta: Math.max(0.004, (radiusMeters / 111000) * 3),
                }}
              >
                <Circle
                  center={campusCoordinate}
                  radius={radiusMeters}
                  strokeColor="#2563EB"
                  strokeWidth={2}
                  fillColor="rgba(37, 99, 235, 0.15)"
                />
                <Marker coordinate={campusCoordinate} />
              </MapView>
            ) : (
              <View style={styles.mapPlaceholder}>
                <Icon name="map" size={28} color="#64748B" />
                <Text style={styles.mapPlaceholderText}>No campus location set yet</Text>
              </View>
            )}
            <View style={styles.tapToEditBadge}>
              <Icon name="map" size={14} color="#FFFFFF" />
              <Text style={styles.tapToEditText}>Tap to Pick on Google Maps</Text>
            </View>
          </CardButton>

          {Boolean(pickedAddress) && (
            <Text style={[styles.pickedAddress, { color: palette.textSecondary }]}>
              📍 {pickedAddress}
            </Text>
          )}

          {/* Open Map Button */}
          <AppButton
            title={campusCoordinate ? 'Change Location on Google Maps' : 'Pick Location on Google Maps'}
            variant="primary"
            size="md"
            icon="map"
            style={{ marginBottom: 12 }}
            onPress={() => setMapModalVisible(true)}
          />

          <View style={styles.coordsRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <AppInput
                label="Latitude"
                value={latitude}
                onChangeText={setLatitude}
                keyboardType="numeric"
                placeholder="Pick on map"
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppInput
                label="Longitude"
                value={longitude}
                onChangeText={setLongitude}
                keyboardType="numeric"
                placeholder="Pick on map"
              />
            </View>
          </View>

          <AppInput
            label="Geofence Radius (Meters)"
            value={radius}
            onChangeText={setRadius}
            keyboardType="numeric"
            placeholder="200"
            helperText="Employees must be within this main campus radius to register attendance check-ins."
          />
        </View>

        {/* Google Maps location picker (real coordinates) */}
        <MapLocationPickerModal
          visible={mapModalVisible}
          initialCoordinate={campusCoordinate}
          radiusMeters={radiusMeters}
          campusName={mainCampus.trim()}
          palette={palette}
          onCancel={() => setMapModalVisible(false)}
          onConfirm={handleMapConfirm}
        />

        {/* Default Salary & Deduction Policy */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Default Salary & Deduction Policy
          </Text>
          <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
            Standard payroll values used across HR calculators
          </Text>

          <AppInput
            label="Standard Working Days / Month"
            value={workingDaysPerMonth}
            onChangeText={setWorkingDaysPerMonth}
            keyboardType="numeric"
            placeholder="22"
          />

          <AppInput
            label="Default Absence Deduction (PKR / Day)"
            value={absenceDeduction}
            onChangeText={setAbsenceDeduction}
            keyboardType="numeric"
            placeholder="5000"
          />
        </View>

        {/* Save Configuration Button */}
        <AppButton
          title="Save Configuration"
          variant="primary"
          size="lg"
          fullWidth
          onPress={handleSave}
          disabled={!isProfileLoaded}
        />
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
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  mapContainer: {
    height: 180,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    marginBottom: 16,
  },
  mapPlaceholder: {
    alignItems: 'center',
    gap: 6,
  },
  mapPlaceholderText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  pickedAddress: {
    fontSize: 12,
    marginTop: -8,
    marginBottom: 12,
  },
  tapToEditBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tapToEditText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  coordsRow: {
    flexDirection: 'row',
  },
});

export default CompanyProfileScreen;
