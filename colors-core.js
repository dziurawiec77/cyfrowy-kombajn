export const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

function fromHsl(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const channel = n => {
    const k = (n + h / 30) % 12;
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return rgbHex(channel(0), channel(8), channel(4));
}
function hueFromHex(color) {
  const [r, g, b] = color.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const range = max - min;
  let h = 0;
  if (range) h = max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range;
  return ((60 * h + 360) % 360);
}
export function palette(base, mode) {
  const hue = hueFromHex(base);
  const all = { analog: [[-36, .44, .36], [-18, .56, .57], [18, .47, .55], [36, .47, .74]],
    complement: [[0, .39, .32], [0, .51, .76], [180, .55, .42], [180, .58, .73]],
    triad: [[0, .40, .78], [120, .50, .46], [240, .54, .52], [240, .42, .78]],
    mono: [[0, .57, .25], [0, .52, .39], [0, .58, .72], [0, .47, .88]] };
  return [base.toUpperCase(), ...all[mode].map(([shift, s, l]) => fromHsl((hue + shift + 360) % 360, s, l))];
}
