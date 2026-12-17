import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Development only: the browser calls /api/... on the Vite server, and Vite
// forwards it to the API. In production nginx does the same job.
// The application code itself never contains a host name or a port.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.API_TARGET ?? 'http://localhost:3000',
        changeOrigin: false,
      },
    },
  },
});
