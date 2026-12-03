const fs = require('node:fs');

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
fs.copyFileSync(
  'mockServer/mockServiceWorker.js',
  'dist/mockServiceWorker.js',
);
