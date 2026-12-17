import { readFileSync } from 'node:fs';
import { minify } from 'html-minifier-terser';
import { transform } from 'esbuild';
import type { Plugin } from 'vite';

const htmlOptions = {
  collapseWhitespace: true,
  removeComments: true,
  removeEmptyAttributes: true,
  removeRedundantAttributes: true,
  minifyCSS: true,
  minifyJS: true,
  caseSensitive: true
};

export function minifyAssets(): Plugin {
  return {
    name: 'findcdut-minify-assets',
    enforce: 'pre',

    async load(id) {
      const matched = id.match(/^(.*\.(?:css|html))\?raw$/);
      if (!matched) return null;

      const filePath = matched[1];
      const source = readFileSync(filePath, 'utf-8');

      if (filePath.endsWith('.css')) {
        const result = await transform(source, {
          loader: 'css',
          minify: true
        });
        return `export default ${JSON.stringify(result.code.trim())};`;
      }

      return `export default ${JSON.stringify((await minify(source, htmlOptions)).trim())};`;
    },

    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return minify(html, htmlOptions);
      }
    }
  };
}
