import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Base path for GitHub Pages deployment under /<repo-name>/.
// Override via VITE_BASE env variable (set automatically in .github/workflows/deploy.yml),
// or edit the fallback string below to match your repository name.
const BASE_PATH = process.env.VITE_BASE || '/organizator/';

function pwaAssetsPlugin() {
  return {
    name: 'pwa-assets',
    apply: 'build',
    generateBundle(_options, bundle) {
      const staticAssets = [
        'manifest.webmanifest',
        'pwa-icon.png',
        'pwa-icon-192.png',
        'pwa-icon-512.png',
        'pwa-icon.svg',
      ];
      const assets = [
        ...Object.keys(bundle).filter((file) => file !== 'sw.js'),
        ...staticAssets,
      ].sort();
      const hash = createHash('sha256');
      for (const file of Object.keys(bundle).sort()) {
        const output = bundle[file];
        hash.update(file);
        hash.update(output.type === 'chunk' ? output.code : output.source);
      }
      for (const file of staticAssets) {
        hash.update(file);
        hash.update(readFileSync(new URL(`./public/${file}`, import.meta.url)));
      }
      const version = hash.digest('hex').slice(0, 12);
      const worker = readFileSync(new URL('./src/service-worker.js', import.meta.url), 'utf8')
        .replaceAll('__PWA_CACHE_VERSION__', version);

      this.emitFile({
        type: 'asset',
        fileName: 'precache-manifest.json',
        source: JSON.stringify({ assets }),
      });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker });
    },
  };
}

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : BASE_PATH,
  plugins: [react(), pwaAssetsPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase-vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
}));
