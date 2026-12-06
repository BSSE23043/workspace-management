import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Web client for the Workspace Management System (WMS).
// Talks to the same Express + MySQL backend as the React Native app.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
