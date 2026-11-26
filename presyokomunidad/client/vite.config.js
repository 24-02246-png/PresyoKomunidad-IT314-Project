import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Dev server proxies /api to the Express backend, so the browser never needs CORS setup.
export default defineConfig({ plugins: [react()], server: { port: 5173, proxy: { '/api': 'http://localhost:5000', '/uploads': 'http://localhost:5000' } } });
