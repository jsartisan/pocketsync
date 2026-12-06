import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { sentryPlugins } from './vite.sentry.mjs';

// https://vitejs.dev/config
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@romie/device-profiles': fileURLToPath(
        new URL('./src/packages/device-profiles/src', import.meta.url)
      ),
      '@romie/ra-hasher': fileURLToPath(new URL('./src/packages/ra-hasher/src', import.meta.url)),
    },
  },
  optimizeDeps: {
    include: ['@tabler/icons-react'],
  },
  build: {
    sourcemap: true,
  },
  plugins: [tailwindcss(), react(), ...sentryPlugins()],
});
