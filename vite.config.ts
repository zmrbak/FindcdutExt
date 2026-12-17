import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import { readFileSync } from 'node:fs';
import { minifyAssets } from './scripts/minify-plugin.ts';

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8')
);
const manifest = {
  ...JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf-8')),
  version
};

export default defineConfig({
  base: './',
  build: {
    minify: 'esbuild',
    cssMinify: 'esbuild'
  },
  plugins: [crx({ manifest }), minifyAssets()]
});
