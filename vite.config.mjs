import { defineConfig } from 'vite';
// relative paths, so that dist/ can be put into any folder of a web server
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500 }, server: { port: 5173 }, preview: { port: 4173 } });
