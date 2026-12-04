import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const integracion = args.includes('--integracion');
const cov = args.includes('--cov');
const extra = args.filter(a => a !== '--integracion' && a !== '--cov');

const jestArgs = ['jest', '--runInBand'];
if (cov) jestArgs.push('--coverage');

const env = { ...process.env };
if (integracion) {
  jestArgs.push('tests/integracion.spec.ts');
  env.JEST_INTEGRACION = '1';
}
if (env.JEST_INTEGRACION === '1') {
  if (!env.RESEND_API_KEY_PRUEBAS) env.RESEND_API_KEY = '';
} else {
  jestArgs.push('--testPathIgnorePatterns=integracion\\.spec\\.ts');
}

const res = spawnSync('npx', [...jestArgs, ...extra], { stdio: 'inherit', shell: true, env });
process.exit(res.status ?? 1);
