import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// In development, /api requests are proxied to the API so the browser sees a single origin.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
      '/docs': { target: apiTarget, changeOrigin: true },
    },
  },
});
