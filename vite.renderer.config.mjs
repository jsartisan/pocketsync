import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';
import { sentryPlugins } from './vite.sentry.mjs';

// https://vitejs.dev/config
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./app', import.meta.url)),
      '@romie/device-profiles': fileURLToPath(
        new URL('./app/packages/device-profiles/src', import.meta.url)
      ),
      '@pokketsync/native-feel': fileURLToPath(
        new URL('./app/packages/native-feel/src', import.meta.url)
      ),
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
