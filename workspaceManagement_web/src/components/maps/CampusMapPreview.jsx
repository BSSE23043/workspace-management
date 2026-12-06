import { useEffect, useRef, useState } from 'react';
import { hasGoogleMapsKey, isValidCoordinate, loadGoogleMaps, zoomForRadius } from '../../services/googleMaps';
import { Icon } from '../ui';

// Static preview of the saved geofence (mobile: lite-mode MapView with a
// Circle + Marker). Uses Google Maps when a key is configured, otherwise an
// OpenStreetMap embed so the page still shows the real location.
const GoogleMiniMap = ({ center, radius, onError }) => {
  const ref = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const overlays = [];
    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !ref.current) return;
        const pos = { lat: center.latitude, lng: center.longitude };
        const map = new maps.Map(ref.current, {
          center: pos,
          zoom: zoomForRadius(radius),
          disableDefaultUI: true,
          gestureHandling: 'none',
          keyboardShortcuts: false,
          clickableIcons: false,
        });
        overlays.push(
          new maps.Circle({
            map,
            center: pos,
            radius,
            strokeColor: '#2563EB',
            strokeWeight: 2,
            fillColor: '#2563EB',
            fillOpacity: 0.15,
            clickable: false,
          }),
          new maps.Marker({ map, position: pos, clickable: false })
        );
      })
      .catch((err) => !cancelled && onError(err));
    return () => {
      cancelled = true;
      overlays.forEach((o) => o.setMap(null));
    };
  }, [center.latitude, center.longitude, radius, onError]);

  return <div ref={ref} className="map-fill" />;
};

const OsmEmbed = ({ center, radius }) => {
  const d = Math.max(0.003, (radius / 111000) * 2.2);
  const bbox = [center.longitude - d, center.latitude - d * 0.7, center.longitude + d, center.latitude + d * 0.7].join(',');
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${center.latitude},${center.longitude}`;
  return <iframe title="Campus location map" src={src} className="map-fill map-iframe" loading="lazy" />;
};

export const CampusMapPreview = ({ coordinate, radius = 200, onClick }) => {
  const [googleFailed, setGoogleFailed] = useState(false);
  const valid = isValidCoordinate(coordinate);
  const useGoogle = valid && hasGoogleMapsKey && !googleFailed;

  return (
    <div className="map-preview">
      {!valid ? (
        <div className="map-placeholder">
          <Icon name="map" size={28} />
          <span>No campus location set yet</span>
        </div>
      ) : useGoogle ? (
        <GoogleMiniMap center={coordinate} radius={radius} onError={() => setGoogleFailed(true)} />
      ) : (
        <OsmEmbed center={coordinate} radius={radius} />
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
