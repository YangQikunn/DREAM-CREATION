// Copies the single-file build to the project root: F:\fjord-flight\index.html is the deliverable.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.join(root, 'dist', 'index.html');
const to = path.join(root, 'index.html');
fs.copyFileSync(from, to);
console.log(`[build] index.html  ${(fs.statSync(to).size / 1024 / 1024).toFixed(2)} MB`);
