import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' — относительные пути к ассетам, чтобы сайт работал на GitHub Pages
// по адресу https://<user>.github.io/<repo>/ без перенастройки.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false },
});
