import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchCompanyProfile, saveCompanyProfile } from '../../services/adminApi';
import { hasGoogleMapsKey, isValidCoordinate } from '../../services/googleMaps';
import { Page } from '../../components/layout/AppShell';
import CampusMapPreview from '../../components/maps/CampusMapPreview';
import MapLocationPickerModal from '../../components/maps/MapLocationPickerModal';
import { Alert, Button, Card, Chip, ChipGroup, Icon, InlineFeedback, Input, Loader, useInlineFeedback } from '../../components/ui';
import { ALL_DAYS, normalizeWorkingDays } from './companyConstants';

// Web port of CompanyProfileScreen: identity & schedule, main-campus geofence
// (Google Maps picker) and the default salary / deduction policy.
const CompanyProfilePage = () => {
  const { currentUser } = useAuth();
  const { feedback, showFeedback } = useInlineFeedback();
  const companyId = currentUser?.companyId;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  const [name, setName] = useState('');
  const [enterpriseId, setEnterpriseId] = useState('');
  const [mainCampus, setMainCampus] = useState('');
  const [timezone, setTimezone] = useState('');
  const [workingDays, setWorkingDays] = useState(['M', 'T1', 'W', 'T2', 'F']);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radius, setRadius] = useState('200');
  const [workingDaysPerMonth, setWorkingDaysPerMonth] = useState('22');
  const [absenceDeduction, setAbsenceDeduction] = useState('5000');
  const [pickedAddress, setPickedAddress] = useState('');

  const campusCoordinate = useMemo(() => {
    const c = { latitude: parseFloat(latitude), longitude: parseFloat(longitude) };
    return isValidCoordinate(c) ? c : null;
  }, [latitude, longitude]);
  const radiusMeters = parseInt(radius, 10) || 200;

  useEffect(() => {
    if (!companyId) {
      setLoading(false);
      return;
    }
    fetchCompanyProfile(companyId)
      .then((company) => {
        const c = company || {};
        setName(c.name || '');
        setEnterpriseId(c.enterpriseId || companyId);
        setMainCampus(c.mainCampus || '');
        setTimezone(c.timezone || '');
        if (Array.isArray(c.workingDays) && c.workingDays.length > 0) setWorkingDays(normalizeWorkingDays(c.workingDays));
        setLatitude(c.latitude != null ? String(c.latitude) : '');
        setLongitude(c.longitude != null ? String(c.longitude) : '');
        setRadius(String(c.geofenceRadiusMeters || 200));
        setWorkingDaysPerMonth(String(c.standardWorkingDaysPerMonth || 22));
        setAbsenceDeduction(String(c.defaultAbsenceDeduction || 5000));
      })
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [companyId]);

  const toggleDay = (key) =>
    setWorkingDays((days) => (days.includes(key) ? days.filter((d) => d !== key) : [...days, key]));

  const handleMapConfirm = (picked) => {
    setLatitude(picked.latitude.toFixed(6));
    setLongitude(picked.longitude.toFixed(6));
    setRadius(String(picked.radiusMeters));
    setPickedAddress([picked.placeName, picked.address].filter(Boolean).join(' — '));
    if (!mainCampus.trim() && (picked.placeName || picked.address)) {
      setMainCampus(picked.placeName || picked.address);
    }
    setPickerOpen(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!campusCoordinate) {
      setFormError(
        'Campus Location Missing — pick the main campus on the map (or enter a valid latitude between -90 and 90 and longitude between -180 and 180) before saving.'
      );
      return;
    }
    setSaving(true);
    try {
      await saveCompanyProfile(companyId, {
        name: name.trim(),
        mainCampus: mainCampus.trim(),
        timezone: timezone.trim(),
        workingDays: normalizeWorkingDays(workingDays),
        latitude: campusCoordinate.latitude,
        longitude: campusCoordinate.longitude,
        geofenceRadiusMeters: radiusMeters,
        standardWorkingDaysPerMonth: parseInt(workingDaysPerMonth, 10) || 22,
        defaultAbsenceDeduction: parseInt(absenceDeduction, 10) || 5000,
      });
      showFeedback('success', 'Configuration Saved', 'Company profile and main campus geofence policy updated.');
    } catch (err) {
      showFeedback('danger', 'Save Failed', err.message || 'Could not save company profile to database.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Page eyebrow="Company Admin Portal" title="Company Profile & Geofence Policy" back="/admin">
        <Loader label="Loading company profile…" />
      </Page>
    );
  }

  return (
    <Page
      eyebrow="Company Admin Portal"
      title="Company Profile & Geofence Policy"
      subtitle={enterpriseId ? `Enterprise ID: ${enterpriseId}` : undefined}
      back="/admin"
    >
      <InlineFeedback feedback={feedback} />
      {Boolean(loadError) && <Alert tone="danger" title="Could not load the saved profile">{loadError}</Alert>}
      <form onSubmit={handleSave} noValidate>
        <div className="grid-2 align-start">
          <div className="stack">
            <Card title="Company Profile & Operational Schedule" subtitle="Base identity and business operating cycle">
              <Input label="Company Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Your Company Name" />
              <Input
                label="System Operating Timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="Asia/Karachi (GMT+05:00)"
              />
              <span className="field-label">Active Working Days (Shift Schedule)</span>
              <ChipGroup>
                {ALL_DAYS.map((d) => (
                  <Chip key={d.key} label={d.label} variant="day" selected={workingDays.includes(d.key)} onClick={() => toggleDay(d.key)} />
                ))}
              </ChipGroup>
            </Card>

            <Card title="Default Salary & Deduction Policy" subtitle="Standard payroll values used across HR calculators">
              <Input
                label="Standard Working Days / Month"
                value={workingDaysPerMonth}
                onChange={(e) => setWorkingDaysPerMonth(e.target.value)}
                inputMode="numeric"
                placeholder="22"
              />
              <Input
                label="Default Absence Deduction (PKR / Day)"
                value={absenceDeduction}
                onChange={(e) => setAbsenceDeduction(e.target.value)}
                inputMode="numeric"
                placeholder="5000"
              />
            </Card>
          </div>

          <Card title="Main Campus Location & Geofence Perimeter" subtitle="Single headquarters location & geofence radius configuration">
            <Input
              label="Main Campus Name / Location"
              value={mainCampus}
              onChange={(e) => setMainCampus(e.target.value)}
              placeholder="e.g. Main Campus — Lahore HQ"
            />
            <CampusMapPreview coordinate={campusCoordinate} radius={radiusMeters} onClick={() => setPickerOpen(true)} />
            {Boolean(pickedAddress) && (
              <p className="picked-address">
                <Icon name="location" size={14} /> {pickedAddress}
              </p>
            )}
            <Button icon="map" fullWidth className="mb-12" onClick={() => setPickerOpen(true)}>
              {campusCoordinate
                ? `Change Location${hasGoogleMapsKey ? ' on Google Maps' : ''}`
                : `Pick Location${hasGoogleMapsKey ? ' on Google Maps' : ''}`}
            </Button>
            <div className="grid-2">
              <Input label="Latitude" value={latitude} onChange={(e) => setLatitude(e.target.value)} inputMode="decimal" placeholder="Pick on map" />
              <Input label="Longitude" value={longitude} onChange={(e) => setLongitude(e.target.value)} inputMode="decimal" placeholder="Pick on map" />
            </div>
            <Input
              label="Geofence Radius (Meters)"
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              inputMode="numeric"
              placeholder="200"
              helperText="Employees must be within this main campus radius to register attendance check-ins."
            />
          </Card>
        </div>

        {Boolean(formError) && <Alert tone="danger">{formError}</Alert>}
        <div className="form-actions">
          <Button type="submit" size="lg" loading={saving} icon="checkmark">
            Save Configuration
          </Button>
        </div>
      </form>

      <MapLocationPickerModal
        open={pickerOpen}
        initialCoordinate={campusCoordinate}
        radiusMeters={radiusMeters}
        campusName={mainCampus.trim()}
        onCancel={() => setPickerOpen(false)}
        onConfirm={handleMapConfirm}
      />
    </Page>
  );
};

export default CompanyProfilePage;
