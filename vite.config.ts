import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base because GitHub Pages serves the app under /<repository>/.
  // With './' every asset, the manifest and the service worker resolve next to
  // index.html, so the app works whatever the repository ends up being called.
  base: './',
  // Shown in Settings, so it is clear which deploy a phone is running.
  define: { __BUILT_AT__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    preact(),
    VitePWA({
      // autoUpdate: a new deploy replaces the cached app on the next launch,
      // without a prompt. There is one user and no server state to migrate.
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Fitness',
        short_name: 'Fitness',
        description: 'Personal minimalist gym tracker',
        // Relative start_url and scope keep the installed app inside the
        // repository subpath on GitHub Pages.
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0a0c11',
        theme_color: '#0a0c11',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache everything the build emits: the app must work fully
        // offline after the first visit, including in a gym basement.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,webmanifest}'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
