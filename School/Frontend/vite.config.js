import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev only: send the bare root (and any path outside /school/) to the app,
// instead of Vite's "public base URL" notice.
const redirectToBase = {
  name: 'redirect-to-base',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = req.url || '/';
      if (url === '/' || url === '/index.html' || url === '/school') {
        res.statusCode = 302;
        res.setHeader('Location', '/school/');
        return res.end();
      }
      next();
    });
  },
};

// Build only: make stylesheets non-render-blocking so the inline boot loader in
// index.html paints immediately on slow connections. The loader stays up until
// the main CSS has applied (see utils/bootLoader.js), so there is no unstyled flash.
const nonBlockingCss = {
  name: 'non-blocking-css',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      return html.replace(/<link rel="stylesheet"([^>]*?)href="([^"]+)"([^>]*)>/g, (tag, a, href, b) =>
        `<link rel="stylesheet"${a}href="${href}"${b} media="print" onload="this.media='all'"><noscript>${tag}</noscript>`);
    },
  },
};

// The Android and iOS apps (npm run build:app): served from the root of the app, talking to the live
// server unless VITE_API_BASE_URL says otherwise, with fonts from the app instead of Google.
const isApp = process.env.CAPACITOR === 'true';
if (isApp) process.env.VITE_API_BASE_URL ||= 'https://kanthast.in/school/api/v1';
const noWebFonts = {
  name: 'app-no-web-fonts',
  transformIndexHtml: (html) =>
    html.replace(/<noscript>.*?<\/noscript>/gs, '').replace(/<link[^>]+fonts\.g(oogleapis|static)\.com[^>]*>/g, ''),
};

export default defineConfig({
  plugins: [
    react(),
    nonBlockingCss,
    redirectToBase,
    isApp && noWebFonts,
  ],
  base: isApp ? '/' : '/school/',
  // Dev: this app runs on :5174 under /school/. Its API calls go to
  // /school/api/... (same paths as production) and are forwarded to the local
  // School backend on :4011 with the /school prefix removed.
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/school/api': {
        target: process.env.VITE_DEV_PROXY_TARGET || 'http://localhost:4011',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/school/, ''),
      },
    },
  },
  build: {
    outDir: isApp ? 'dist/app' : 'dist/school',
    // The browsers supported before Vite 8, which would otherwise drop older phones.
    target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
    rolldownOptions: {
      output: {
        // Libraries that change rarely get their own files, so browsers keep them between releases.
        codeSplitting: {
          groups: [
            { name: 'vendor', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 3 },
            { name: 'router', test: /node_modules[\\/](react-router|react-router-dom)[\\/]/, priority: 2 },
            { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
})
