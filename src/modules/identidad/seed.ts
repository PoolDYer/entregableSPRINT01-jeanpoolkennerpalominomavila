import { hash } from 'bcryptjs';
import { BaseDatos } from '../../infra/db';

async function datosDemo() {
  const clave = process.env.ADMIN_PASSWORD;
  if (!clave || clave.length < 12) throw new Error('Configura ADMIN_PASSWORD con al menos 12 caracteres');
  const db = new BaseDatos();
  try {
    await db.pool.query("INSERT INTO usuarios(email,nombre,clave,rol) VALUES('admin@sifitur.test','Administración TI',$1,'ADMIN_TI') ON CONFLICT(email) DO NOTHING", [await hash(clave,12)]);
    console.log('Cuenta local: admin@sifitur.test');
  } finally { await db.onModuleDestroy(); }
}
datosDemo().catch(e => { console.error(e.message); process.exitCode = 1; });
