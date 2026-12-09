import { Inflate, Zip, ZipDeflate, ZipPassThrough } from './vendor-fflate.mjs';

const mib = 1024 ** 2;
const maxInput = 160 * mib;
const maxFile = 64 * mib;
const maxOutput = 150 * mib;
const maxEntries = 300;
const cp437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let i = 0; i < 8; i++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value >>> 0;
});
function checksum(bytes, seed) {
  let crc = seed;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return crc >>> 0;
}
const utf8 = new TextDecoder('utf-8', { fatal: true });
function decodeName(bytes, flags) {
  if (flags & 2048) return utf8.decode(bytes);
  return Array.from(bytes, byte => byte < 128 ? String.fromCharCode(byte) : cp437[byte - 128]).join('');
}
export function archivePath(name) {
  const clean = name.normalize('NFC');
  const chunks = clean.replace(/\/$/, '').split('/');
  if (clean.length > 240 || chunks.length > 20 || chunks.some(chunk => !chunk || chunk === '.' || chunk === '..' ||
    /[\\:\x00-\x1f<>|?*\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(chunk) ||
    /^[ .]|[ .]$/.test(chunk) || /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(chunk))) {
    throw new Error('Archiwum zawiera niebezpieczną lub nieobsługiwaną nazwę pliku.');
  }
  return clean;
}
function ensureUnique(entries) {
  const types = new Map();
  const actual = new Set();
  for (const { name, directory } of entries) {
    const path = name.toLocaleLowerCase('und').replace(/\/$/, '');
    if (actual.has(path)) throw new Error('Archiwum zawiera powtórzoną nazwę pliku lub folderu.');
    actual.add(path);
    const parts = path.split('/');
    for (let i = 1; i <= parts.length; i++) {
      const current = parts.slice(0, i).join('/');
      const isDirectory = i !== parts.length || directory;
      if (types.has(current) && types.get(current) !== isDirectory) throw new Error('W archiwum plik i katalog mają tę samą ścieżkę.');
      types.set(current, isDirectory);
    }
  }
}

async function blobView(file, offset, length) {
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(length) || length < 0 ||
      offset + length > file.size) throw new Error('Archiwum ZIP jest ucięte lub uszkodzone.');
  return new DataView(await file.slice(offset, offset + length).arrayBuffer());
}
function fromView(view, offset, length) {
  return new Uint8Array(view.buffer, offset, length);
}

export async function inspectZip(file) {
  if (!file || file.size < 22 || file.size > maxInput) throw new Error('Wybierz archiwum ZIP do 160 MB.');
  const tailOffset = Math.max(0, file.size - (65535 + 22));
  const tail = await blobView(file, tailOffset, file.size - tailOffset);
  let end = tail.byteLength - 22;
  while (end >= 0 && (tail.getUint32(end, true) !== 0x06054b50 || end + 22 + tail.getUint16(end + 20, true) !== tail.byteLength)) end--;
  if (end < 0) throw new Error('Brakuje katalogu centralnego prawidłowego ZIP.');
  const count = tail.getUint16(end + 10, true);
  const bytes = tail.getUint32(end + 12, true);
  const offset = tail.getUint32(end + 16, true);
  if (tail.getUint16(end + 4, true) || tail.getUint16(end + 6, true) || count !== tail.getUint16(end + 8, true) ||
    count > maxEntries || bytes > 3 * mib || offset + bytes !== tailOffset + end) {
    throw new Error('Obsługiwane są pojedyncze archiwa ZIP do 300 wpisów. ZIP64 i archiwa wieloczęściowe są poza zakresem.');
  }
  const central = await blobView(file, offset, bytes);
  const entries = [];
  let sum = 0;
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > bytes || central.getUint32(cursor, true) !== 0x02014b50) throw new Error('Nieprawidłowy katalog ZIP.');
    const flag = central.getUint16(cursor + 8, true);
    const method = central.getUint16(cursor + 10, true);
    const crc = central.getUint32(cursor + 16, true);
    const zipped = central.getUint32(cursor + 20, true);
    const size = central.getUint32(cursor + 24, true);
    const nameSize = central.getUint16(cursor + 28, true);
    const extra = central.getUint16(cursor + 30, true);
    const comment = central.getUint16(cursor + 32, true);
    const platform = central.getUint8(cursor + 5);
    const attributes = central.getUint32(cursor + 38, true);
    const type = (attributes >>> 28) & 15;
    const position = central.getUint32(cursor + 42, true);
    const start = cursor + 46;
    cursor = start + nameSize + extra + comment;
    if (cursor > bytes || !nameSize || nameSize > 960 || position + 30 > offset ||
      (flag & ~0x080e) || ![0, 8].includes(method) || central.getUint16(start - 12, true)) {
      throw new Error('ZIP zawiera zaszyfrowany lub nieobsługiwany wpis.');
    }
    const names = fromView(central, start, nameSize);
    const name = archivePath(decodeName(names, flag));
    const directory = name.endsWith('/');
    if (((platform === 3 || platform === 19) && type !== 0 && type !== (directory ? 4 : 8)) ||
        (attributes & 0x40) || (directory && size !== 0)) throw new Error('Archiwum zawiera dowiązanie albo plik specjalny.');
    if (size > maxFile || (sum += size) > maxOutput || (method === 0 && zipped !== size) ||
      position + 30 + zipped > offset || (size > 10 * mib && size / Math.max(1, zipped) > 250)) {
      throw new Error('Archiwum przekracza dopuszczalny rozmiar lub współczynnik kompresji.');
    }
    entries.push({ name, directory, size, zipped, crc, flag, method, position, names, centralOffset: offset });
  }
  if (cursor !== bytes) throw new Error('Nadmiarowe dane w katalogu ZIP.');
  ensureUnique(entries);
  return entries;
}

export async function readZipEntry(archive, entry) {
  const header = await blobView(archive, entry.position, 30);
  if (header.getUint32(0, true) !== 0x04034b50 || header.getUint16(6, true) !== entry.flag ||
    header.getUint16(8, true) !== entry.method || header.getUint16(26, true) !== entry.names.length) {
    throw new Error('Nagłówek lokalny ZIP nie odpowiada katalogowi.');
  }
  const offset = entry.position + 30;
  const name = fromView(await blobView(archive, offset, entry.names.length), 0, entry.names.length);
  if (name.some((value, i) => value !== entry.names[i])) throw new Error('Nazwa wpisu ZIP jest niespójna.');
  const payload = offset + name.length + header.getUint16(28, true);
  if (payload + entry.zipped > entry.centralOffset) throw new Error('Wpis ZIP wychodzi poza granice danych.');
  if (entry.directory) return new Blob();
  let total = 0;
  let crc = 0xffffffff;
  const chunks = [];
  function output(bytes) {
    total += bytes.byteLength;
    if (total > entry.size || total > maxFile) throw new Error('Rozpakowany wpis przekroczył zadeklarowany rozmiar.');
    crc = checksum(bytes, crc);
    chunks.push(bytes.slice());
  }
  const inflate = entry.method === 8 ? new Inflate(output) : null;
  try {
    for (let i = 0; i < entry.zipped; i += 16384) {
      const end = Math.min(entry.zipped, i + 16384);
      const bytes = new Uint8Array(await archive.slice(payload + i, payload + end).arrayBuffer());
      if (inflate) inflate.push(bytes, end === entry.zipped);
      else output(bytes);
    }
  } catch {
    throw new Error('Nie udało się rozpakować danych lub istnieje rozbieżność rozmiarów ZIP.');
  }
  if (total !== entry.size || ((crc ^ 0xffffffff) >>> 0) !== entry.crc) throw new Error('Suma kontrolna lub rozmiar wpisu ZIP się nie zgadza.');
  return new Blob(chunks, { type: 'application/octet-stream' });
}

export async function writeZip(entries, compress = false) {
  let inputBytes = 0;
  if (!entries.length || entries.length > maxEntries) throw new Error('Wybierz od 1 do 300 plików.');
  const confirmed = entries.map(({ file, name }) => {
    const path = archivePath(name);
    if (!file || path.endsWith('/') || file.size > maxFile || (inputBytes += file.size) > maxOutput) {
      throw new Error('Każdy plik może mieć do 64 MB. Łączny rozmiar partii to 150 MB.');
    }
    return { file, name: path };
  });
  ensureUnique(confirmed);
  const chunks = [];
  const zip = new Zip((error, bytes) => {
    if (error) throw error;
    chunks.push(bytes);
  });
  for (const entry of confirmed) {
    const part = compress && entry.file.size <= 10 * mib ? new ZipDeflate(entry.name, { level: 4 }) : new ZipPassThrough(entry.name);
    zip.add(part);
    for await (const bytes of entry.file.stream()) part.push(bytes);
    part.push(new Uint8Array(), true);
  }
  zip.end();
  return new Blob(chunks, { type: 'application/zip' });
}
