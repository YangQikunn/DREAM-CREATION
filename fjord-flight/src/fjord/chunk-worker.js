// Worker shell around the chunk builder: one job at a time, results handed back without copying.
import { createFjord } from './path.js';
import { createSurface } from './surface.js';
import { createChunkBuilder } from './chunk-builder.js';

let builder = null;

self.onmessage = (event) => {
  const msg = event.data;
  if (msg.type === 'init') {
    const fjord = createFjord(msg.seed);
    builder = createChunkBuilder(fjord, createSurface(fjord), msg.sun);
    return;
  }
  try {
    const out = builder.build(msg.job);
    const transfer = [out.position.buffer, out.normal.buffer, out.data.buffer, out.horizon.buffer, out.index.buffer];
    for (const t of out.trees) transfer.push(t.a.buffer, t.b.buffer);
    if (out.falls) transfer.push(out.falls.position.buffer, out.falls.aFall.buffer, out.falls.aShape.buffer, out.falls.index.buffer);
    if (out.field) transfer.push(out.field.data.buffer);
    self.postMessage({ id: msg.job.id, result: out }, transfer);
  } catch (error) {
    self.postMessage({ id: msg.job.id, error: String(error.stack || error) });
  }
};
