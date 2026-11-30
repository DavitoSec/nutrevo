import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configuración base de Vite para NutriScan.
// Se expone el servidor en la red local para poder probar la PWA desde el móvil.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    target: 'es2020',
  },
});
