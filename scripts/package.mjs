import { ZipArchive } from 'archiver';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync
} from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const distDir = resolve(projectRoot, 'dist');
const releaseDir = resolve(projectRoot, 'release');

if (!existsSync(resolve(distDir, 'manifest.json'))) {
  throw new Error('未找到 dist/manifest.json，请先运行 pnpm build');
}

const { version } = JSON.parse(readFileSync(resolve(projectRoot, 'package.json'), 'utf-8'));
const manifestPath = resolve(distDir, 'manifest.json');
writeFileSync(manifestPath, JSON.stringify(JSON.parse(readFileSync(manifestPath, 'utf-8'))));

function stripNewlines(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const filePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      stripNewlines(filePath);
    } else if (['.js', '.css', '.html'].includes(extname(entry.name))) {
      const source = readFileSync(filePath, 'utf-8');
      const minified = source.replace(/\r?\n/g, '');
      if (minified !== source) writeFileSync(filePath, minified);
    }
  }
}
stripNewlines(distDir);
mkdirSync(releaseDir, { recursive: true });

const zipPath = resolve(releaseDir, `findcdut-ext-v${version}.zip`);
const output = createWriteStream(zipPath);
const archive = new ZipArchive({ zlib: { level: 9 } });

await new Promise((resolvePromise, rejectPromise) => {
  output.on('close', resolvePromise);
  output.on('error', rejectPromise);
  archive.on('error', rejectPromise);
  archive.pipe(output);
  archive.directory(distDir, false);
  archive.finalize();
});

console.log(`[zip] 已生成 ${zipPath} (${statSync(zipPath).size} bytes)`);
