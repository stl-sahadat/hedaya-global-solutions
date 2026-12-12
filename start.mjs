// Starts both mirrored sites and keeps them alive until Ctrl+C.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const sites = [
  { name: 'Hedaya Global Solutions (hgspro.com)', dir: 'build/hgs', port: 4173 },
  { name: 'Care Guide (careguidebd.com)', dir: 'build/care', port: 4174 }
];

const children = [];
for (const s of sites) {
  const child = spawn(process.execPath, [path.join(ROOT, 'server.mjs'), s.dir, String(s.port)], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', d => process.stdout.write(`[${s.port}] ${d}`));
  child.stderr.on('data', d => process.stderr.write(`[${s.port}] ${d}`));
  child.on('exit', code => console.log(`[${s.port}] exited (${code})`));
  children.push(child);
}

await new Promise(r => setTimeout(r, 900));
console.log('');
for (const s of sites) {
  console.log(`  ${s.name}`);
  console.log(`    http://127.0.0.1:${s.port}/`);
}
console.log('\nPress Ctrl+C to stop both servers.');

const shutdown = () => {
  for (const c of children) c.kill('SIGTERM');
  setTimeout(() => process.exit(0), 300);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
