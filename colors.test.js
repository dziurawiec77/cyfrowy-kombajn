import test from 'node:test';
import assert from 'node:assert/strict';
import { rgbHex, palette } from './colors-core.js';
import { limitDimensions } from './image-core.js';

test('kolory, metody harmonii i wymiary obrazów', () => {
  assert.equal(rgbHex(255, 0, 13), '#FF000D');
  for (const mode of ['analog', 'complement', 'triad', 'mono']) {
    const p = palette('#328166', mode);
    assert.equal(p.length, 5);
    assert.equal(p[0], '#328166');
    assert.ok(p.every(color => /^#[0-9A-F]{6}$/.test(color)));
  }
  assert.throws(() => limitDimensions(8192, 8192));
  assert.doesNotThrow(() => limitDimensions(1500, 2400));
});
