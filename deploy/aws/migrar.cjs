const { spawnSync } = require('node:child_process');

for (const archivo of ['dist/infra/migrate.js', 'dist/modules/identidad/seed.js']) {
  const resultado = spawnSync(process.execPath, [archivo], { stdio: 'inherit' });
  if (resultado.error) throw resultado.error;
  if (resultado.status !== 0) process.exit(resultado.status ?? 1);
}
