import { defineConfig } from 'tsup';

// Bundles src/server.ts into dist/server.js for production.
// @shop/shared is TypeScript source, so it is bundled IN; npm packages stay external.
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  sourcemap: true,
  clean: true,
  noExternal: [/^@shop\//],
});
