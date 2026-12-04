import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

const PORTAL_HTML_INPUTS = {
  main: path.resolve(import.meta.dirname, 'index.html'),
  login: path.resolve(import.meta.dirname, 'login/index.html'),
  overview: path.resolve(import.meta.dirname, 'overview/index.html'),
  'site-pages': path.resolve(import.meta.dirname, 'site-pages/index.html'),
  brands: path.resolve(import.meta.dirname, 'brands/index.html'),
  news: path.resolve(import.meta.dirname, 'news/index.html'),
  clients: path.resolve(import.meta.dirname, 'clients/index.html'),
  seo: path.resolve(import.meta.dirname, 'seo/index.html'),
  enquiries: path.resolve(import.meta.dirname, 'enquiries/index.html'),
  media: path.resolve(import.meta.dirname, 'media/index.html'),
  users: path.resolve(import.meta.dirname, 'users/index.html'),
  preview: path.resolve(import.meta.dirname, 'preview/index.html'),
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'generate-404-fallback',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const distDir = path.resolve(import.meta.dirname, 'dist');
        const indexPath = path.resolve(distDir, 'index.html');
        if (!fs.existsSync(indexPath)) return;
        fs.copyFileSync(indexPath, path.resolve(distDir, '404.html'));
      },
    },
  ],
  build: {
    rollupOptions: {
      input: PORTAL_HTML_INPUTS,
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true',
  },
});
