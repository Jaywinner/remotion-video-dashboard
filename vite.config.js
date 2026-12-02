import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    watch: {
      ignored: ['**/output/**', '**/video/public/audio/**', '**/uploads/**'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/videos': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/audio': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
      '/generated': {
        target: 'http://localhost:3002',
        changeOrigin: true,
      },
    },
  },
});
