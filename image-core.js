export const pictureTypes = ['image/jpeg', 'image/png', 'image/webp'];
const MiB = 1024 ** 2;

export function canvasOf(width, height) {
  limitDimensions(width, height);
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function limitDimensions(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width > 8192 || height > 8192 || width * height > 24_000_000) {
    throw new Error('Dopuszczalne wymiary to maksymalnie 8192 px boku i 24 megapiksele.');
  }
}
function pictureDimensions(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = (length, offset = 0) => String.fromCharCode(...bytes.slice(offset, offset + length));
  if (bytes.length >= 24 && bytes[0] === 137 && signature(3, 1) === 'PNG' && signature(4, 12) === 'IHDR') {
    return [view.getUint32(16), view.getUint32(20)];
  }
  if (bytes[0] === 255 && bytes[1] === 216) {
    for (let offset = 2; offset + 8 < bytes.length;) {
      if (bytes[offset++] !== 255) break;
      while (bytes[offset] === 255) offset++;
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length) break;
      const size = view.getUint16(offset);
      if (size < 2) break;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return [view.getUint16(offset + 5), view.getUint16(offset + 3)];
      }
      offset += size;
    }
  }
  if (bytes.length >= 30 && signature(4) === 'RIFF' && signature(4, 8) === 'WEBP') {
    const tag = signature(4, 12);
    if (tag === 'VP8X') {
      const read24 = start => bytes[start] + bytes[start + 1] * 256 + bytes[start + 2] * 65536;
      return [1 + read24(24), 1 + read24(27)];
    }
    if (tag === 'VP8 ' && bytes[23] === 0x9d) return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
    if (tag === 'VP8L' && bytes[20] === 0x2f) {
      const data = view.getUint32(21, true);
      return [1 + (data & 0x3fff), 1 + ((data >>> 14) & 0x3fff)];
    }
  }
  throw new Error('Wybierz prawidłowy plik JPG, PNG lub WebP.');
}
export async function inspectImage(file) {
  if (!file || file.size < 12 || file.size > 25 * MiB) throw new Error('Wybierz plik graficzny do 25 MB.');
  const bytes = new Uint8Array(await file.slice(0, 2 * MiB).arrayBuffer());
  const dimensions = pictureDimensions(bytes);
  limitDimensions(...dimensions);
  return dimensions;
}
export async function withBitmap(file, operation) {
  await inspectImage(file);
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw new Error('Nie udało się odczytać obrazu. Plik może być uszkodzony.'); }
  try {
    limitDimensions(bitmap.width, bitmap.height);
    return await operation(bitmap);
  } finally { bitmap.close(); }
}
export function canvasFile(canvas, type = 'image/png', quality = .92) {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality }).then(file => {
    if (file.type !== type) throw new Error('Przeglądarka nie obsługuje zapisu wybranego formatu.');
    return file;
  });
  return new Promise((resolve, reject) => canvas.toBlob(file => {
    if (!file || file.type !== type) reject(new Error('Przeglądarka nie obsługuje zapisu wybranego formatu.'));
    else resolve(file);
  }, type, quality));
}
