import { compare } from './text-core.js';
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ value: compare(data.before, data.after) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
