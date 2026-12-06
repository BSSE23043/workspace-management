// Web client -> WMS backend base URL.
// The browser runs on the same PC as the backend, so plain localhost works.
// Override with VITE_API_BASE_URL in a .env file (see .env.example).
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default API_BASE_URL;
