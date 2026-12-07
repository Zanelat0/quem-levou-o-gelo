import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const proxy = {
  '/api': {
    target: 'http://127.0.0.1:5001',
    rewrite: (path: string) => `/demo-quem-levou-o-gelo/us-central1/api${path}`,
  },
};

export default defineConfig({
  plugins: [react(), tailwind(), VitePWA({
    registerType: 'autoUpdate',
    manifest: {
      id: '/', name: 'Quem Levou o Gelo?', short_name: 'Levou o Gelo?', lang: 'pt-BR',
      start_url: '/', scope: '/', display: 'standalone', theme_color: '#2b1749', background_color: '#f7eddb',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,woff2,png,webp,webmanifest}'],
      globIgnores: ['**/heic-to-*.js'],
      navigateFallbackDenylist: [/^\/api(?:\/|$)/],
    },
  })],
  server: { proxy },
  preview: { proxy },
});
