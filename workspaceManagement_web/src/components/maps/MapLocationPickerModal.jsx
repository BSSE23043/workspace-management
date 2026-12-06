import { useCallback, useEffect, useRef, useState } from 'react';
import {
  hasGoogleMapsKey,
  isValidCoordinate,
  loadGoogleMaps,
  round6,
  zoomForRadius,
} from '../../services/googleMaps';
import { Alert, Button, Chip, ChipGroup, Icon, Input, Modal, Spinner } from '../ui';

// Web port of MapLocationPickerModal: the Company Admin sets the real
// main-campus geofence centre by clicking the map, clicking a named place,
// dragging the pin, searching an address or using the browser's location.
// The geofence radius is drawn to scale.

const FALLBACK_CENTER = { lat: 30.3753, lng: 69.3451 }; // wide view of Pakistan
const MAP_TYPES = [
  { key: 'roadmap', label: 'Map' },
  { key: 'satellite', label: 'Satellite' },
  { key: 'hybrid', label: 'Hybrid' },
];

const radiusOk = (r) => Number.isFinite(r) && r >= 10 && r <= 5000;

export const MapLocationPickerModal = ({ open, initialCoordinate, radiusMeters, campusName, onCancel, onConfirm }) => {
  const mapEl = useRef(null);
  const mapsRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const geocodeSeq = useRef(0);

  const [pin, setPin] = useState(null);
  const [radiusText, setRadiusText] = useState('200');
  const [mapType, setMapType] = useState('roadmap');
  const [address, setAddress] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [mapStatus, setMapStatus] = useState(hasGoogleMapsKey ? 'loading' : 'nokey');
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const radius = parseInt(radiusText, 10);
  const radiusIsValid = radiusOk(radius);

  // Reset every time the picker opens.
  useEffect(() => {
    if (!open) return;
    const start = isValidCoordinate(initialCoordinate) ? initialCoordinate : null;
    setPin(start);
    setManualLat(start ? String(start.latitude) : '');
    setManualLng(start ? String(start.longitude) : '');
    setRadiusText(String(radiusMeters || 200));
    setAddress('');
    setPlaceName('');
    setQuery('');
    setError('');
    setBusy('');
  }, [open, initialCoordinate, radiusMeters]);

  const movePin = useCallback((lat, lng, { pan = false, name = '' } = {}) => {
    const next = { latitude: round6(lat), longitude: round6(lng) };
    setPin(next);
    setPlaceName(name);
    setManualLat(String(next.latitude));
    setManualLng(String(next.longitude));
    if (pan && mapRef.current) {
      mapRef.current.panTo({ lat: next.latitude, lng: next.longitude });
      mapRef.current.setZoom(Math.max(mapRef.current.getZoom() || 0, 16));
    }
  }, []);

  // Create the Google map once the dialog is open.
  useEffect(() => {
    if (!open || !hasGoogleMapsKey) return undefined;
    let cancelled = false;
    const listeners = [];
    setMapStatus('loading');

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !mapEl.current) return;
        mapsRef.current = maps;
        const start = isValidCoordinate(initialCoordinate)
          ? { lat: initialCoordinate.latitude, lng: initialCoordinate.longitude }
          : null;
        const map = new maps.Map(mapEl.current, {
          center: start || FALLBACK_CENTER,
          zoom: start ? zoomForRadius(radiusMeters) : 5,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: true,
        });
        mapRef.current = map;
        markerRef.current = new maps.Marker({ map, draggable: true, visible: false });
        circleRef.current = new maps.Circle({
          map,
          strokeColor: '#2563EB',
          strokeWeight: 2,
          fillColor: '#2563EB',
          fillOpacity: 0.15,
          clickable: false,
          visible: false,
        });

        listeners.push(
          map.addListener('click', (e) => {
            if (!e.latLng) return;
            if (e.placeId) {
              // Clicked a named place (POI): use its name, suppress the info window.
              e.stop();
              const lat = e.latLng.lat();
              const lng = e.latLng.lng();
              movePin(lat, lng);
              try {
                new maps.places.PlacesService(map).getDetails(
                  { placeId: e.placeId, fields: ['name'] },
                  (place, status) => {
                    if (status === 'OK' && place?.name) setPlaceName(place.name);
                  }
                );
              } catch {
                /* Places API not enabled — the coordinate is still used */
              }
              return;
            }
            movePin(e.latLng.lat(), e.latLng.lng());
          }),
          markerRef.current.addListener('dragend', (e) => movePin(e.latLng.lat(), e.latLng.lng()))
        );
        setMapStatus('ready');
      })
      .catch((err) => {
        if (!cancelled) {
          setMapStatus('failed');
          setError(err.message);
        }
      });

    return () => {
      cancelled = true;
      listeners.forEach((l) => l.remove());
      markerRef.current?.setMap(null);
      circleRef.current?.setMap(null);
      mapRef.current = null;
    };
    // initialCoordinate / radiusMeters only seed the first view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, movePin]);

  // Keep the pin, circle and map type in sync with state.
  useEffect(() => {
    if (mapStatus !== 'ready') return;
    const pos = pin ? { lat: pin.latitude, lng: pin.longitude } : null;
    markerRef.current?.setVisible(Boolean(pos));
    circleRef.current?.setVisible(Boolean(pos) && radiusIsValid);
    if (pos) {
      markerRef.current?.setPosition(pos);
      markerRef.current?.setTitle(campusName || 'Main Campus');
      circleRef.current?.setCenter(pos);
      if (radiusIsValid) circleRef.current?.setRadius(radius);
    }
  }, [pin, radius, radiusIsValid, mapStatus, campusName]);

  useEffect(() => {
    if (mapStatus === 'ready') mapRef.current?.setMapTypeId(mapType);
  }, [mapType, mapStatus]);

  // Reverse-geocode the pin (needs the Geocoding API; silently skipped otherwise).
  useEffect(() => {
    if (!open || !pin || mapStatus !== 'ready' || !mapsRef.current) return;
    const seq = ++geocodeSeq.current;
    setBusy('geocode');
    new mapsRef.current.Geocoder()
      .geocode({ location: { lat: pin.latitude, lng: pin.longitude } })
      .then(({ results }) => seq === geocodeSeq.current && setAddress(results?.[0]?.formatted_address || ''))
      .catch(() => seq === geocodeSeq.current && setAddress(''))
      .finally(() => seq === geocodeSeq.current && setBusy(''));
  }, [pin, open, mapStatus]);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim() || !mapsRef.current) return;
    setBusy('search');
    setError('');
    try {
      const { results } = await new mapsRef.current.Geocoder().geocode({ address: query.trim() });
      const best = results?.[0];
      if (!best) throw new Error('No match');
      movePin(best.geometry.location.lat(), best.geometry.location.lng(), { pan: true });
    } catch {
      setError('No place found for that search. Try a different address, or click the map instead.');
    } finally {
      setBusy('');
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('This browser does not support location access.');
      return;
    }
    setBusy('locate');
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy('');
        movePin(pos.coords.latitude, pos.coords.longitude, { pan: true });
      },
      (err) => {
        setBusy('');
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Allow location access in the browser to drop the pin at your current position.'
            : 'Could not get your location. Make sure location services are on, then try again.'
        );
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const applyManual = () => {
    const c = { latitude: parseFloat(manualLat), longitude: parseFloat(manualLng) };
    if (!isValidCoordinate(c)) {
      setError('Enter a latitude between -90 and 90 and a longitude between -180 and 180.');
      return;
    }
    setError('');
    movePin(c.latitude, c.longitude, { pan: true });
  };

  const handleConfirm = () => {
    if (!pin) {
      setError(hasGoogleMapsKey ? 'Click the map to drop the campus pin first.' : 'Enter the campus coordinates first.');
      return;
    }
    if (!radiusIsValid) {
      setError('Geofence radius must be between 10 and 5000 meters.');
      return;
    }
    onConfirm({ latitude: pin.latitude, longitude: pin.longitude, radiusMeters: radius, address, placeName });
  };

  const showMap = hasGoogleMapsKey && mapStatus !== 'failed';

  return (
    <Modal
      open={open}
      onClose={onCancel}
      width={920}
      title="Pick Main Campus Location"
      subtitle={
        showMap
          ? 'Click the map or a place, drag the pin, search an address or use your current location'
          : 'Enter the campus coordinates or use your current location'
      }
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button icon="checkmark" onClick={handleConfirm} disabled={!pin}>
            Use This Location
          </Button>
        </>
      }
    >
      {!hasGoogleMapsKey && (
        <Alert tone="info" title="Google Maps is not configured for the web app">
          Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to <code>workspaceManagement_web/.env</code> and restart the dev
          server to pick the location on a map.
        </Alert>
      )}
      {Boolean(error) && <Alert tone="danger">{error}</Alert>}

      {showMap && (
        <>
          <form className="map-toolbar" onSubmit={handleSearch}>
            <div className="map-search">
              <Icon name="search" size={16} />
              <input
                className="input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search an address or place…"
                aria-label="Search an address or place"
              />
            </div>
            <Button type="submit" size="sm" variant="outline" loading={busy === 'search'}>
              Search
            </Button>
            <Button size="sm" variant="outline" icon="location" loading={busy === 'locate'} onClick={handleUseMyLocation}>
              My Location
            </Button>
          </form>
          <div className="map-picker">
            <div ref={mapEl} className="map-fill" />
            {mapStatus === 'loading' && (
              <div className="map-overlay">
                <Spinner label="Loading Google Maps…" />
              </div>
            )}
            <div className="map-type-row">
              <ChipGroup>
                {MAP_TYPES.map((t) => (
                  <Chip key={t.key} label={t.label} selected={mapType === t.key} onClick={() => setMapType(t.key)} />
                ))}
              </ChipGroup>
            </div>
            {!pin && mapStatus === 'ready' && <div className="map-hint">Click anywhere to drop the campus pin</div>}
          </div>
        </>
      )}

      {!showMap && (
        <div className="grid-2">
          <Input label="Latitude" value={manualLat} onChange={(e) => setManualLat(e.target.value)} placeholder="e.g. 31.520400" inputMode="decimal" />
          <Input label="Longitude" value={manualLng} onChange={(e) => setManualLng(e.target.value)} placeholder="e.g. 74.358700" inputMode="decimal" />
          <Button variant="outline" onClick={applyManual}>
            Apply Coordinates
          </Button>
          <Button variant="outline" icon="location" loading={busy === 'locate'} onClick={handleUseMyLocation}>
            Use My Current Location
          </Button>
        </div>
      )}

      <div className="coord-banner">
        <div>
          <span className="coord-label">LATITUDE</span>
          <span className="coord-val">{pin ? pin.latitude.toFixed(6) : '—'}</span>
        </div>
        <div>
          <span className="coord-label">LONGITUDE</span>
          <span className="coord-val">{pin ? pin.longitude.toFixed(6) : '—'}</span>
        </div>
        <div>
          <label className="coord-label" htmlFor="geofence-radius">
            RADIUS (m)
          </label>
          <input
            id="geofence-radius"
            className={`input coord-radius ${radiusIsValid ? '' : 'is-invalid'}`}
            value={radiusText}
            onChange={(e) => setRadiusText(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
          />
        </div>
      </div>
      {(placeName || address || busy === 'geocode') && (
        <p className="picked-address">
          <Icon name="location" size={14} />
          {busy === 'geocode' ? 'Looking up address…' : [placeName, address].filter(Boolean).join(' — ')}
        </p>
      )}
    </Modal>
  );
};

export default MapLocationPickerModal;
