import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const rootNodeModules = resolve(__dirname, '..', 'node_modules');
const wpSyncReal = resolve(rootNodeModules, '@wordpress/sync/build-module/index.mjs');

/**
 * Shim missing exports from @wordpress/sync.
 * @wordpress/core-data (a transitive dep of block-editor) imports old API names
 * (createSyncProvider, connectIndexDb, createWebRTCConnection) that were renamed
 * in newer @wordpress/sync versions. We re-export everything plus stub the
 * missing names so the module resolves without error.
 */
function wordpressSyncShim(): Plugin {
  const shimCode = `
    export * from ${JSON.stringify(wpSyncReal)};
    export function createSyncProvider() { return null; }
    export function connectIndexDb() { return null; }
    export function createWebRTCConnection() { return null; }
  `;

  return {
    name: 'wp-sync-shim',
    enforce: 'pre',
    resolveId(source) {
      if (source === '@wordpress/sync') {
        return '\0wp-sync-shim';
      }
    },
    load(id) {
      if (id === '\0wp-sync-shim') {
        return shimCode;
      }
    },
  };
}

export default defineConfig({
  plugins: [wordpressSyncShim(), react()],
  resolve: {
    alias: {
      // Force single React copy — prevents WordPress packages from resolving nested React 18
      react: resolve(rootNodeModules, 'react'),
      'react-dom': resolve(rootNodeModules, 'react-dom'),
      // Force single copies of all @wordpress/* packages that maintain shared
      // singleton state (registries, stores, hooks). Without these aliases,
      // nested copies create separate instances — stores registered by one
      // package become invisible to another, causing runtime crashes.
      '@wordpress/data': resolve(rootNodeModules, '@wordpress/data'),
      '@wordpress/blocks': resolve(rootNodeModules, '@wordpress/blocks'),
      '@wordpress/block-editor': resolve(rootNodeModules, '@wordpress/block-editor'),
      '@wordpress/block-library': resolve(rootNodeModules, '@wordpress/block-library'),
      '@wordpress/rich-text': resolve(rootNodeModules, '@wordpress/rich-text'),
      '@wordpress/upload-media': resolve(rootNodeModules, '@wordpress/upload-media'),
      '@wordpress/hooks': resolve(rootNodeModules, '@wordpress/hooks'),
      '@wordpress/compose': resolve(rootNodeModules, '@wordpress/compose'),
      '@wordpress/element': resolve(rootNodeModules, '@wordpress/element'),
      '@wordpress/components': resolve(rootNodeModules, '@wordpress/components'),
      '@wordpress/i18n': resolve(rootNodeModules, '@wordpress/i18n'),
      '@wordpress/preferences': resolve(rootNodeModules, '@wordpress/preferences'),
      '@wordpress/interface': resolve(rootNodeModules, '@wordpress/interface'),
      '@wordpress/plugins': resolve(rootNodeModules, '@wordpress/plugins'),
      '@wordpress/icons': resolve(rootNodeModules, '@wordpress/icons'),
      '@wordpress/primitives': resolve(rootNodeModules, '@wordpress/primitives'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:3001',
    },
    fs: {
      allow: [rootNodeModules, '.'],
    },
  },
  optimizeDeps: {
    // Don't pre-bundle @wordpress/sync so our shim plugin can intercept it
    exclude: ['@wordpress/sync'],
    // CJS deps used by @wordpress/* that bypass pre-bundling need explicit inclusion
    include: [
      'fast-deep-equal/es6',
      'remove-accents',
      'colord',
      'deepmerge',
      'diff',
      'change-case',
      'is-plain-object',
    ],
  },
});
