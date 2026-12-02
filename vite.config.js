import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  // In development and preview, /api goes to the local API server (npm run api).
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true, proxy: { '/api': 'http://localhost:8080' } },
  preview: { host: '0.0.0.0', port: 3000, allowedHosts: true, proxy: { '/api': 'http://localhost:8080' } },
  worker: { format: 'es' },
  build: {
    target: 'es2020',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        privacy: fileURLToPath(new URL('./privacy.html', import.meta.url)),
        terms: fileURLToPath(new URL('./terms.html', import.meta.url)),
      },
    },
  },
});
