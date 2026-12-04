import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BaseDatos } from './db';

async function migrar() {
  const db = new BaseDatos();
  try {
    await db.transaccion(async cx => {
      await cx.query('SELECT pg_advisory_xact_lock(451121)');
      await cx.query('CREATE TABLE IF NOT EXISTS migraciones(nombre text PRIMARY KEY, aplicada timestamptz DEFAULT now())');
      for (const archivo of (await readdir('migrations')).filter(nombre => nombre.endsWith('.sql')).sort()) {
        if (await db.una('SELECT nombre FROM migraciones WHERE nombre=$1', [archivo], cx)) continue;
        await cx.query(await readFile(join('migrations', archivo), 'utf8'));
        await cx.query('INSERT INTO migraciones(nombre) VALUES($1)', [archivo]);
        console.log('Migración aplicada', archivo);
      }
    });
  } finally { await db.onModuleDestroy(); }
}
migrar().catch(error => { console.error('Error de migración', error.message); process.exitCode = 1; });
