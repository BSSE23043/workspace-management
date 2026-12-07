import { useCallback, useEffect, useRef, useState } from 'react';
import { hasGoogleMapsKey, isValidCoordinate, loadGoogleMaps, zoomForRadius } from '../../services/googleMaps';
import { Icon } from '../ui';

// Geofence preview with optional office/user recenter controls. Uses Google
// Maps when a key is configured, otherwise an OpenStreetMap embed.
const GoogleMiniMap = ({ center, userCoordinate, focusCoordinate, focusTarget, radius, onError }) => {
  const ref = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const overlays = [];
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !ref.current) return;
        const office = { lat: center.latitude, lng: center.longitude };
        const focused = {
          lat: focusCoordinate.latitude,
          lng: focusCoordinate.longitude,
        };
        const map = new maps.Map(ref.current, {
          center: focused,
          zoom: focusTarget === 'user' ? 17 : zoomForRadius(radius),
          disableDefaultUI: true,
          gestureHandling: 'cooperative',
          keyboardShortcuts: false,
          clickableIcons: false,
        });
        overlays.push(
          new maps.Circle({
            map,
            center: office,
            radius,
            strokeColor: '#2563EB',
            strokeWeight: 2,
            fillColor: '#2563EB',
            fillOpacity: 0.15,
            clickable: false,
          }),
          new maps.Marker({ map, position: office, title: 'Office', clickable: false })
        );
        if (isValidCoordinate(userCoordinate)) {
          overlays.push(
            new maps.Marker({
              map,
              position: {
                lat: userCoordinate.latitude,
                lng: userCoordinate.longitude,
              },
              title: 'My location',
              clickable: false,
              icon: {
                path: maps.SymbolPath.CIRCLE,
                scale: 7,
                fillColor: '#16A34A',
                fillOpacity: 1,
                strokeColor: '#FFFFFF',
                strokeWeight: 2,
              },
            })
          );
        }
      })
      .catch((err) => !cancelled && onError(err));
    return () => {
      cancelled = true;
      overlays.forEach((o) => o.setMap(null));
    };
  }, [
    center.latitude,
    center.longitude,
    focusCoordinate.latitude,
    focusCoordinate.longitude,
    focusTarget,
    onError,
    radius,
    userCoordinate?.latitude,
    userCoordinate?.longitude,
  ]);

  return <div ref={ref} className="map-fill" />;
};

const OsmEmbed = ({ center, radius, userCoordinate, focusTarget }) => {
  const focused = focusTarget === 'user' && isValidCoordinate(userCoordinate)
    ? userCoordinate
    : center;
  const d = Math.max(0.003, (radius / 111000) * 2.2);
  const bbox = [
    focused.longitude - d,
    focused.latitude - d * 0.7,
    focused.longitude + d,
    focused.latitude + d * 0.7,
  ].join(',');
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${focused.latitude},${focused.longitude}`;
  return <iframe title="Campus location map" src={src} className="map-fill map-iframe" loading="lazy" />;
};

export const CampusMapPreview = ({
  coordinate,
  radius = 200,
  onClick,
  userCoordinate,
  showLocationControls = false,
}) => {
  const [googleFailed, setGoogleFailed] = useState(false);
  const valid = isValidCoordinate(coordinate);
  const userValid = isValidCoordinate(userCoordinate);
  const [focusTarget, setFocusTarget] = useState('office');
  const useGoogle = valid && hasGoogleMapsKey && !googleFailed;
  const focusCoordinate = focusTarget === 'user' && userValid ? userCoordinate : coordinate;
  const handleGoogleError = useCallback(() => setGoogleFailed(true), []);

  return (
    <div className="map-preview">
      {!valid ? (
        <div className="map-placeholder">
          <Icon name="map" size={28} />
          <span>No campus location set yet</span>
        </div>
      ) : useGoogle ? (
        <GoogleMiniMap
          center={coordinate}
          userCoordinate={userCoordinate}
          focusCoordinate={focusCoordinate}
          focusTarget={focusTarget}
          radius={radius}
          onError={handleGoogleError}
        />
      ) : (
        <OsmEmbed
          center={coordinate}
          radius={radius}
          userCoordinate={userCoordinate}
          focusTarget={focusTarget}
        />
      )}
      {showLocationControls && valid && (
        <div className="map-recenter-controls" aria-label="Map location controls">
          <button
            type="button"
            className="map-recenter-button"
            aria-pressed={focusTarget === 'office'}
            onClick={() => setFocusTarget('office')}
          >
            Office
          </button>
          <button
            type="button"
            className="map-recenter-button"
            aria-pressed={focusTarget === 'user'}
            disabled={!userValid}
            onClick={() => setFocusTarget('user')}
          >
            My location
          </button>
        </div>
      )}
      {onClick && (
        <button type="button" className="map-preview-hit" onClick={onClick} aria-label="Open Google Maps location picker">
          <span className="map-badge">
            <Icon name="map" size={14} /> {hasGoogleMapsKey ? 'Click to Pick on Google Maps' : 'Click to set the location'}
          </span>
        </button>
      )}
    </div>
  );
};

export default CampusMapPreview;
