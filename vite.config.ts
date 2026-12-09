import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createProgressSyncPlugin } from './viteProgressPlugin.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), createProgressSyncPlugin()],
  server: {
    watch: {
      ignored: ['**/progress/**', '**/my json files/**', '**/.monkeychord.*'],
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
