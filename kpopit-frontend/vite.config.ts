import { defineConfig } from 'vite'
import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'
import { spaFallbackPreview } from './vite-plugins/spaFallbackPreview.ts'
import { markdownPosts } from './vite-plugins/markdownPosts.ts'

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  envDir: process.env.E2E_ISOLATED === 'true' ? false : undefined,
  plugins: [
    reactRouter(),
    tailwindcss(),
    spaFallbackPreview(),
    markdownPosts(),
    // ANALYZE=true npm run build → build/bundle-stats.html (client bundle only, gzip sizes).
    process.env.ANALYZE === 'true' && !isSsrBuild &&
      visualizer({ filename: 'build/bundle-stats.html', template: 'treemap', gzipSize: true }),
  ],
  // The browser build split into 150 files, most under 2 KB, and each page preloaded 60-85 of them.
  // Code shared by the same set of pages goes in one chunk, and pieces under 20 KB join the nearest one.
  build: isSsrBuild ? undefined : {
    rolldownOptions: {
      output: {
        // Merged chunks would otherwise run some modules before what they import, and every page crashed.
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [{ name: 'shared', test: /[\\/](node_modules|src)[\\/]/, entriesAware: true, entriesAwareMergeThreshold: 20_000 }],
        },
      },
    },
  },
  // Scan every module at dev startup: a dependency found later makes Vite answer 504 and reload the
  // page (mid-test on a cold CI cache).
  optimizeDeps: {
    entries: ['app/**/*.{ts,tsx}', 'src/**/*.{ts,tsx}'],
  },
  server: {
    // Node resolves "localhost" to ::1 on macOS, so the default bound IPv6 only and IPv4 clients got
    // nothing. 127.0.0.1 matches the backend and the proxy; browsers reach it from localhost too.
    host: '127.0.0.1',
    proxy: {
        '/api': {
            // DEV_API_TARGET lets a second local stack (another port) run next to the default one.
            target: process.env.DEV_API_TARGET ?? 'http://127.0.0.1:5000',
            changeOrigin: true,
            cookieDomainRewrite: 'localhost'
        }
    },
    // Test and Lighthouse runs write reports (and the E2E email outbox) here; watching them would reload the dev server mid-run.
    watch: {
        ignored: ['**/playwright-report/**', '**/test-results/**', '**/blob-report/**', '**/.lighthouseci/**', '**/lighthouse/**', '**/.email-outbox/**', '**/build/**', '**/.react-router/**']
    }
}
}))
