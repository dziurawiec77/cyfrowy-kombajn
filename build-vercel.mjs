import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('./', import.meta.url));
const output = join(root, '.vercel/output');
const func = join(output, 'functions/serve.func');
execFileSync(process.execPath, ['build.mjs', '--private'], { cwd: root, stdio: 'inherit' });
await rm(output, { recursive: true, force: true });
await mkdir(func, { recursive: true });
await mkdir(join(output, 'static'), { recursive: true });
await cp(join(root, 'dist'), join(func, 'dist'), { recursive: true });
for (const name of ['private-server.mjs', 'gate-template.mjs']) await cp(join(root, name), join(func, name));
await writeFile(join(func, 'package.json'), JSON.stringify({ type: 'module' }));
await writeFile(join(func, '.vc-config.json'), JSON.stringify({
  runtime: 'nodejs24.x', handler: 'private-server.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 10
}, null, 2));
await writeFile(join(output, 'config.json'), JSON.stringify({
  version: 3, routes: [{ src: '^/(.*)$', dest: '/serve?__asset=$1' }]
}, null, 2));
console.log('Vercel: prywatna funkcja z zasobami; katalog publiczny pusty.');
