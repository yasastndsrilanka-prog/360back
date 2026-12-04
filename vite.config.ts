import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

const BACKEND_PORTAL_ROUTES = [
  { route: '/login', title: 'Sign In — CMS Backend Portal | 360 Management' },
  { route: '/overview', title: 'Overview — CMS Backend Portal | 360 Management' },
  { route: '/site-pages', title: 'Site & Pages — CMS Backend Portal | 360 Management' },
  { route: '/brands', title: 'Brands & Tablet Showcase — CMS Backend Portal | 360 Management' },
  { route: '/news', title: 'News & Journal — CMS Backend Portal | 360 Management' },
  { route: '/clients', title: 'Clients & Feedbacks — CMS Backend Portal | 360 Management' },
  { route: '/seo', title: 'SEO & Routes — CMS Backend Portal | 360 Management' },
  { route: '/enquiries', title: 'Enquiries — CMS Backend Portal | 360 Management' },
  { route: '/media', title: 'Media Library — CMS Backend Portal | 360 Management' },
  { route: '/users', title: 'CMS Users — CMS Backend Portal | 360 Management' },
  { route: '/preview', title: 'Website Preview — CMS Backend Portal | 360 Management' },
];

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'generate-backend-portal-pages',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const distDir = path.resolve(import.meta.dirname, 'dist');
        const indexPath = path.resolve(distDir, 'index.html');
        if (!fs.existsSync(indexPath)) return;

        const baseHtml = fs.readFileSync(indexPath, 'utf8');
        for (const entry of BACKEND_PORTAL_ROUTES) {
          const clean = entry.route.replace(/^\/+|\/+$/g, '');
          const dir = path.resolve(distDir, clean);
          fs.mkdirSync(dir, { recursive: true });
          const html = baseHtml.replace(
            /<title>[\s\S]*?<\/title>/i,
            `<title>${entry.title}</title>`
          );
          fs.writeFileSync(path.resolve(dir, 'index.html'), html);
        }
        fs.writeFileSync(path.resolve(distDir, '404.html'), baseHtml);
      },
    },
  ],
  server: {
    host: '0.0.0.0',
    port: 4000,
    hmr: process.env.DISABLE_HMR !== 'true',
  },
});
