import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load env from monorepo root .env, then apps/web/.env (the latter overrides).
  const rootEnv = loadEnv(mode, path.resolve(__dirname, '../..'), '');
  const localEnv = loadEnv(mode, __dirname, '');
  const env = { ...rootEnv, ...localEnv };

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      strictPort: false,
      host: true,
      allowedHosts: ['dazzler-isotope-overview.ngrok-free.dev'],
      proxy: {
        // Single ngrok tunnel pattern: forward Telegram → Vite → bot webhook server
        '/telegram/webhook': {
          target: `http://localhost:${env.BOT_WEBHOOK_PORT ?? '8443'}`,
          changeOrigin: true,
        },
        '/api': {
          target: env.API_BASE_URL ?? 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(
        env.VITE_API_BASE_URL ?? 'http://localhost:3001',
      ),
      'import.meta.env.VITE_APP_NAME': JSON.stringify(env.VITE_APP_NAME ?? 'Javits07'),
    },
    build: {
      outDir: 'dist',
      sourcemap: true,
      target: 'es2022',
    },
  };
});
