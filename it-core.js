import { decimal } from './csv-core.js';

export function radix(input, base) {
  const numbers = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[\da-f]+$/i };
  const clean = input.trim();
  const sign = clean.startsWith('-') ? -1n : 1n;
  const text = clean.replace(/^[+-]/, '').replace(/^0[xbo]/i, prefix => {
    const wanted = { 2: '0b', 8: '0o', 16: '0x' }[base];
    return prefix.toLowerCase() === wanted ? '' : prefix;
  });
  if (text.length > 4096 || !numbers[base]?.test(text)) throw new Error('Wpisz poprawną liczbę całkowitą w wybranym systemie (do 4096 cyfr).');
  const prefix = { 2: '0b', 8: '0o', 10: '', 16: '0x' }[base];
  return sign * BigInt(prefix + text);
}

export function ipAddress(integer) {
  return [24, 16, 8, 0].map(shift => (integer >>> shift) & 255).join('.');
}
export function subnet(raw) {
  const result = raw.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!result) throw new Error('Podaj adres z prefiksem, np. 192.168.1.10/24.');
  const [a, b, c, d, prefix] = result.slice(1).map(Number);
  if ([a, b, c, d].some(x => x > 255) || prefix > 32) throw new Error('Oktety muszą mieć wartości 0–255, a prefiks 0–32.');
  const address = ((((a * 256) + b) * 256 + c) * 256 + d) >>> 0;
  const size = 2 ** (32 - prefix);
  const start = Math.floor(address / size) * size;
  const end = start + size - 1;
  return { prefix, size, mask: ipAddress((2 ** 32 - size) >>> 0), start: ipAddress(start), end: ipAddress(end),
    first: ipAddress(prefix < 31 ? start + 1 : start), last: ipAddress(prefix < 31 ? end - 1 : end),
    hosts: prefix < 31 ? size - 2 : size };
}

export function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let latin = '';
  for (let i = 0; i < bytes.length; i += 8192) latin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(latin);
}
export function fromBase64(encoded) {
  const candidate = encoded.replace(/\s/g, '').replaceAll('-', '+').replaceAll('_', '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(candidate) || candidate.length % 4 === 1 ||
      (candidate.includes('=') && candidate.length % 4 !== 0)) throw new Error('Wpisz poprawny ciąg Base64.');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(candidate), char => char.charCodeAt(0)));
  } catch {
    throw new Error('Ciąg nie jest poprawnym Base64 kodującym tekst UTF-8.');
  }
}

export function downloadTime(size, sizeUnit, speed, speedUnit, overhead) {
  const bytes = decimal(size) * ({ B: 1, MB: 1e6, GB: 1e9, TB: 1e12, MiB: 2 ** 20, GiB: 2 ** 30 }[sizeUnit]);
  const bitsPerSecond = decimal(speed) * ({ 'kb/s': 1e3, 'Mb/s': 1e6, 'Gb/s': 1e9, 'MB/s': 8e6, 'MiB/s': 8 * 2 ** 20 }[speedUnit]);
  const service = decimal(overhead);
  if (!Number.isFinite(bytes) || bytes < 0 || !Number.isFinite(bitsPerSecond) || bitsPerSecond <= 0 ||
    !Number.isFinite(service) || service < 0 || service >= 100) throw new Error('Podaj nieujemny rozmiar, dodatnią szybkość i narzut w przedziale od 0 do poniżej 100%.');
  const seconds = bytes * 8 / (bitsPerSecond * (1 - service / 100));
  if (!Number.isFinite(seconds)) throw new Error('Wynik wykracza poza zakres obliczeń.');
  return seconds;
}

export function buildTree(source) {
  const tree = new Map();
  const paths = [];
  const kinds = new Map();
  for (const line of source.split(/\r?\n/).map(x => x.trim()).filter(Boolean)) {
    const directory = line.endsWith('/');
    const path = line.replace(/\/$/, '');
    if (path.length > 240) throw new Error('Ścieżka może mieć do 240 znaków.');
    const parts = path.split('/');
    if (parts.some(x => !x.trim() || x === '.' || x === '..' || /[<>:"\\|?*\x00-\x1f]/.test(x))) {
      throw new Error(`Niedozwolona ścieżka: ${line}`);
    }
    let node = tree;
    for (const [i, part] of parts.entries()) {
      const current = parts.slice(0, i + 1).join('/');
      const isDirectory = i < parts.length - 1 || directory;
      if (kinds.has(current) && kinds.get(current) !== isDirectory) throw new Error(`Ścieżka występuje jako plik i katalog: ${current}`);
      kinds.set(current, isDirectory);
      if (!node.has(part)) node.set(part, new Map());
      node = node.get(part);
    }
    if (!paths.includes(line)) paths.push(line);
    if (paths.length > 1000 || kinds.size > 4000) throw new Error('Struktura może mieć do 1000 ścieżek i 4000 pozycji.');
  }
  if (!paths.length) throw new Error('Podaj co najmniej jedną ścieżkę.');
  const result = [];
  function walk(node, prefix, parent) {
    const entries = [...node];
    for (const [i, [name, next]] of entries.entries()) {
      const last = i === entries.length - 1;
      const path = parent ? parent + '/' + name : name;
      result.push(`${prefix}${last ? '└── ' : '├── '}${name}${kinds.get(path) ? '/' : ''}`);
      walk(next, prefix + (last ? '    ' : '│   '), path);
    }
  }
  walk(tree, '', '');
  return { display: result.join('\n'), paths };
}
