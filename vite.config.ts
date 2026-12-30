import { defineConfig } from 'vite';

// Relative base so the built bundle works from any static host path.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
  },
});
