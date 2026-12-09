import { sha256 } from './vendor-noble-sha2.mjs';
import { inspectZip, readZipEntry, writeZip } from './zip-core.js';

async function hashFile(file) {
  if (!file || file.size > 2 * 1024 ** 3) throw new Error('Wybierz plik o rozmiarze do 2 GB.');
  const hash = sha256.create();
  for await (const chunk of file.stream()) hash.update(chunk);
  return Array.from(hash.digest(), x => x.toString(16).padStart(2, '0')).join('');
}
async function inspect(file) {
  return (await inspectZip(file)).map(({ name, size, zipped, directory }) => ({ name, size, zipped, directory }));
}
async function extract(file, name) {
  const entry = (await inspectZip(file)).find(item => item.name === name && !item.directory);
  if (!entry) throw new Error('Brak wybranego pliku w ZIP.');
  return readZipEntry(file, entry);
}

const operations = {
  hash: async ({ files }) => {
    if (!files.length || files.length > 10) throw new Error('Wybierz od 1 do 10 plików.');
    const values = [];
    for (const file of files) values.push({ name: file.name, digest: await hashFile(file) });
    return values;
  },
  zip: ({ entries, compress }) => writeZip(entries, compress),
  inspect: ({ file }) => inspect(file),
  extract: ({ file, name }) => extract(file, name)
};
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ value: await operations[data.operation](data) });
  } catch (error) {
    self.postMessage({ error: error.message || 'Nie udało się przetworzyć pliku.' });
  }
};
