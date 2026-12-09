import { el, format } from './ui.js';
import { summarize } from './csv-core.js';

export function plot(values, labels, name, type = 'line') {
  const summary = summarize(values);
  if (!summary) throw new Error('W tej kolumnie nie ma liczb.');
  const { min, max } = summary;
  const svg = (tag, attrs, content) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) element.setAttribute(k, v);
    if (content !== undefined) element.textContent = content;
    return element;
  };
  const lower = type === 'bar' ? Math.min(min, 0) : min;
  const upper = type === 'bar' ? Math.max(max, 0) : max;
  const y = number => upper === lower ? 120 : 218 - (number - lower) / (upper - lower) * 190;
  const sampling = Math.max(1, Math.ceil(values.length / (type === 'bar' ? 100 : 600)));
  const x = (i) => 78 + i * 532 / Math.max(1, values.length - 1);
  const title = svg('title', {}, `Wykres: ${name}`);
  const description = svg('desc', {}, `Minimum ${format(min)}, maksimum ${format(max)}. ${summary.n} pomiarów.`);
  const output = svg('svg', { viewBox: '0 0 640 256', role: 'img', 'aria-label': `Wykres: ${name}`, class: 'data-chart' });
  output.append(title, description);
  for (let grid = 0; grid <= 4; grid++) {
    const value = lower + (upper - lower) * grid / 4;
    const py = upper === lower ? 218 - grid * 47.5 : y(value);
    output.append(svg('line', { x1: 76, y1: py, x2: 614, y2: py, class: 'chart-grid' }),
      svg('text', { x: 70, y: py + 4, 'text-anchor': 'end' }, format(value, 3)));
  }
  const picked = [];
  for (let start = 0; start < values.length; start += sampling) {
    if (sampling === 1 || type === 'bar') {
      if (Number.isFinite(values[start])) picked.push(start);
      continue;
    }
    const group = values.slice(start, start + sampling);
    const valid = group.map((n, i) => [n, start + i]).filter(([n]) => Number.isFinite(n));
    if (valid.length) {
      const byValue = valid.sort((a, b) => a[0] - b[0]);
      picked.push(...new Set([byValue[0][1], byValue.at(-1)[1]].sort((a, b) => a - b)));
    }
  }
  if (type === 'bar') {
    const width = Math.min(20, 380 / picked.length);
    for (const i of picked) {
      const py = y(values[i]);
      output.append(svg('rect', { x: x(i) - width / 2, y: Math.min(py, y(0)), width,
        height: Math.max(1, Math.abs(y(0) - py)), class: 'chart-fill' }));
    }
  } else {
    let last = -Infinity;
    const path = picked.map(i => {
      const part = `${i - last > sampling * 2 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(values[i]).toFixed(1)}`;
      last = i;
      return part;
    }).join(' ');
    output.append(svg('path', { d: path, fill: 'none', class: 'chart-stroke' }));
    if (picked.length === 1) output.append(svg('circle', { cx: x(picked[0]), cy: y(values[picked[0]]), r: 4, class: 'chart-fill' }));
  }
  const trim = (label) => String(label).length > 32 ? String(label).slice(0, 29) + '…' : String(label);
  output.append(svg('text', { x: 76, y: 242 }, trim(labels[0] ?? 1)),
    svg('text', { x: 612, y: 242, 'text-anchor': 'end' }, trim(labels.at(-1) ?? values.length)));
  return el('figure', { class: 'plot' }, output, el('figcaption', {},
    sampling > 1 ? `Oś X przedstawia kolejność zapisanych pomiarów. Wykres pokazuje próbkę z ${values.length} wierszy.` : 'Oś X przedstawia kolejność zapisanych wierszy.'));
}
