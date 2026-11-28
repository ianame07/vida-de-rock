import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    // Servidor do jogo (apps/server) em desenvolvimento.
    proxy: {
      '/api': `http://127.0.0.1:${process.env.GAME_SERVER_PORT ?? 8787}`,
      '/ws': { target: `ws://127.0.0.1:${process.env.GAME_SERVER_PORT ?? 8787}`, ws: true },
    },
  },
});
