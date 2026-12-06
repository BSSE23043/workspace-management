// Lazy loader for the Google Maps JavaScript API — the web counterpart of the
// react-native-maps Google provider used by the mobile app.
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
export const hasGoogleMapsKey = Boolean(GOOGLE_MAPS_API_KEY);

let loaderPromise = null;

export const loadGoogleMaps = () => {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (!hasGoogleMapsKey) {
    return Promise.reject(new Error('Google Maps API key is not configured (VITE_GOOGLE_MAPS_API_KEY).'));
  }
  if (loaderPromise) return loaderPromise;

  loaderPromise = new Promise((resolve, reject) => {
    const callbackName = '__wmsGoogleMapsReady';
    window[callbackName] = () => {
      delete window[callbackName];
      resolve(window.google.maps);
    };
    // Google calls this on an invalid / referrer-blocked key.
    window.gm_authFailure = () => reject(new Error('Google Maps rejected the API key. Check its HTTP-referrer restrictions.'));

    const params = new URLSearchParams({
      key: GOOGLE_MAPS_API_KEY,
      v: 'weekly',
      libraries: 'places',
      callback: callbackName,
      loading: 'async',
    });
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      loaderPromise = null;
      reject(new Error('Could not load Google Maps. Check your internet connection.'));
    };
    document.head.appendChild(script);
  });
  return loaderPromise;
};

export const isValidCoordinate = (c) =>
  Boolean(c) &&
  Number.isFinite(c.latitude) &&
  Number.isFinite(c.longitude) &&
  Math.abs(c.latitude) <= 90 &&
  Math.abs(c.longitude) <= 180;

export const round6 = (n) => Math.round(n * 1e6) / 1e6;

// Zoom level that comfortably fits a geofence of the given radius.
export const zoomForRadius = (radius) => {
  const r = Math.max(10, Number(radius) || 200);
  return Math.max(3, Math.min(19, Math.round(16 - Math.log2(r / 150))));
};
