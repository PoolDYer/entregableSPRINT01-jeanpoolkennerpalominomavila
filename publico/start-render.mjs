import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextCli = require.resolve('next/dist/bin/next');
const port = String(process.env.PORT ?? 3200);
const child = spawn(process.execPath, [nextCli, 'start', '--hostname', '0.0.0.0', '--port', port], {
  stdio: 'inherit',
});

child.on('error', error => {
  console.error('No se pudo iniciar el portal público', error.message);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
