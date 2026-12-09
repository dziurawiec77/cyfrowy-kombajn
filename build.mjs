import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { unzipSync } from './vendor-fflate.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const out = join(root, 'dist');
const essential = [
  'index.html', 'manifest.webmanifest', 'style.css', 'icon.svg', 'kompozycja.svg',
  'icon-192.png', 'icon-512.png', 'maskable-512.png', 'app.js', 'catalog.js', 'ui.js', 'store.js'
];
const excluded = new Set(['build.mjs', 'sw-template.js', 'package.json', 'package-lock.json', 'audit-axe.min.js']);
const assets = (await readdir(root, { withFileTypes: true }))
  .filter(entry => entry.isFile() && !excluded.has(entry.name) && !entry.name.includes('.test.') &&
    /\.(?:html|css|m?js|webmanifest|svg|png|wasm|bcmap|pfb|ttf|bin|json)$/.test(entry.name)).map(entry => entry.name).sort();
await rm(out, { recursive: true, force: true });
await mkdir(out);
const hash = createHash('sha256');
for (const file of assets) {
  if (/\.m?js$/.test(file) && !file.startsWith('vendor-') && !file.startsWith('pdf.')) {
    execFileSync(process.execPath, ['--check', join(root, file)], { stdio: 'inherit' });
  }
  hash.update(file).update(await readFile(join(root, file)));
  await copyFile(join(root, file), join(out, file));
}
const pdfArchive = await readFile(join(root, 'pdf-assets.zip'));
hash.update(pdfArchive);
const offline = assets.map(name => './' + name);
for (const [name, bytes] of Object.entries(unzipSync(pdfArchive))) {
  if (!/^(?:cmaps|standard_fonts|wasm|iccs)\/[\w.-]+$/.test(name) || name.includes('..')) throw new Error('Nieprawidłowa ścieżka w zasobach PDF.');
  offline.push('./pdf-assets/' + name);
  const target = join(out, 'pdf-assets', name);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, bytes);
}
const version = hash.digest('hex').slice(0, 16);
const worker = await readFile(join(root, 'sw-template.js'), 'utf8');
await writeFile(join(out, 'sw.js'), worker.replace("'__VERSION__'", JSON.stringify(version))
  .replace("'__ESSENTIAL__'", JSON.stringify(['./', ...essential.map(name => './' + name)]))
  .replace("'__OFFLINE__'", JSON.stringify(offline)));
await writeFile(join(out, '.nojekyll'), '');
console.log(`Cyfrowy Kombajn: ${assets.length} lokalnych zasobów, wersja ${version}.`);
