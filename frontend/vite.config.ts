import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // O navegador só fala com o Vite, que repassa /api ao backend. Assim não é preciso CORS.
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:3333' },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
