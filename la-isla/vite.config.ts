import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',                                   // funciona en cualquier carpeta (GitHub Pages incluido)
  build: { outDir: 'jugar', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
  plugins: [VitePWA({
    registerType: 'autoUpdate',
    injectRegister: false,                      // se registra en main.ts
    manifest: {
      name: 'La Isla', short_name: 'La Isla', lang: 'es',
      description: 'Mundo abierto en San Fernando y Cádiz',
      display: 'fullscreen', orientation: 'landscape', start_url: '.', scope: '.',
      background_color: '#0f2b3a', theme_color: '#0f2b3a',
      icons: [
        { src: 'iconos/192.png', sizes: '192x192', type: 'image/png' },
        { src: 'iconos/512.png', sizes: '512x512', type: 'image/png' },
        { src: 'iconos/512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,json,png,webp,ogg,txt}'], maximumFileSizeToCacheInBytes: 8e6 },
  })],
});
