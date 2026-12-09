import { canvasOf, withBitmap } from './image-core.js';
import './vendor-jsqr.js';

self.onmessage = async ({ data: file }) => {
  try {
    const value = await withBitmap(file, bitmap => {
      const ratio = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
      const canvas = canvasOf(Math.round(bitmap.width * ratio), Math.round(bitmap.height * ratio));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = self.jsQR(pixels.data, canvas.width, canvas.height, { inversionAttempts: 'attemptBoth' });
      if (!code) throw new Error('Brak czytelnego kodu QR. Spróbuj użyć wyraźnego zdjęcia z większym kodem.');
      return code.data;
    });
    self.postMessage({ value });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
