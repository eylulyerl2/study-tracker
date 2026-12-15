import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Development only: the client calls relative URLs such as /api/tasks, and Vite forwards them
    // to the API on port 3000. In the Compose stack nginx does the same job.
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});