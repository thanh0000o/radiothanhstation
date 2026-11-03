import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Two pages: the public "coming soon" page and the stereo behind a pin.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        station: resolve(__dirname, 'station.html'),
      },
    },
  },
});
