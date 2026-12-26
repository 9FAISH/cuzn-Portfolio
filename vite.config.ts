import { defineConfig } from 'vite'
// Relative base so the built folder can be hosted anywhere, including a sub-path.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html' } } },
})
