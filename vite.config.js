import { defineConfig } from 'vite';

// In development the other games come from the live site through a proxy. That puts them on the
// same origin as this page, as on gitguy268.github.io, so sharing progress works locally too.
const games = { target: 'https://gitguy268.github.io', changeOrigin: true };

export default defineConfig(({ command }) => ({
  root: 'src',
  publicDir: '../public',
  base: command === 'serve' ? '/spot-world/' : './',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 1000 },
  server: { port: 5195, strictPort: true, proxy: { '^/(spot-(?!world)[a-z-]+|cozy-christmas-lab)/': games } },
}));
