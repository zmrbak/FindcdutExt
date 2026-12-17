import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(
  readFileSync(new URL('./manifest.json', import.meta.url), 'utf-8')
);

export default defineConfig({
  base: './',
  plugins: [crx({ manifest })]
});
