import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { unzipSync } from './vendor-fflate.mjs';

const root = fileURLToPath(new URL('./', import.meta.url));
const privateBuild = process.argv.includes('--private');
const out = join(root, 'dist');
const essential = [
  'index.html', 'manifest.webmanifest', 'style.css', 'icon.svg', 'kompozycja.svg',
  'icon-192.png', 'icon-512.png', 'maskable-512.png', 'app.js', 'catalog.js', 'ui.js', 'store.js', 'theme.js', 'private-session.js'
];
const excluded = new Set(['build.mjs', 'sw-template.js', 'package.json', 'package-lock.json', 'audit-axe.min.js', 'private-server.mjs', 'gate-template.mjs', 'build-vercel.mjs', 'private-sw-template.js', 'local-private.mjs', 'vercel.json']);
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
if (privateBuild) {
  const html = (await readFile(join(out, 'index.html'), 'utf8'))
    .replace('<html lang="pl">', '<html lang="pl" data-private="true" data-session="checking">')
    .replace('rel="manifest"', 'rel="manifest" crossorigin="use-credentials"')
    .replace('<body>', '<body><div id="private-curtain" role="region" aria-label="Stan sesji"><p>Sprawdzanie sesji…</p></div>');
  await writeFile(join(out, 'index.html'), html);
  hash.update(html);
}
const version = hash.digest('hex').slice(0, 16);
const worker = await readFile(join(root, 'sw-template.js'), 'utf8');
await writeFile(join(out, 'sw.js'), privateBuild
  ? await readFile(join(root, 'private-sw-template.js'), 'utf8')
  : worker.replace("'__VERSION__'", JSON.stringify(version))
  .replace("'__ESSENTIAL__'", JSON.stringify(['./', ...essential.map(name => './' + name)]))
  .replace("'__OFFLINE__'", JSON.stringify(offline)));
await writeFile(join(out, '.nojekyll'), '');
console.log(`Cyfrowy Kombajn: ${assets.length} lokalnych zasobów, wersja ${version}.`);
