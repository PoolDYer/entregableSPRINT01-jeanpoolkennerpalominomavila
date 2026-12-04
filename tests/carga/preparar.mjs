import pg from 'pg';
import { JwtService } from '@nestjs/jwt';
import { writeFile } from 'node:fs/promises';

const ruta=process.env.DATOS_CARGA;
const clave=process.env.JWT_SECRET;
const url=process.env.DATABASE_URL??'postgres://sifitur:desarrollo@127.0.0.1:55433/sifitur';
if(!ruta||!clave||!['localhost','127.0.0.1'].includes(new URL(url).hostname))throw new Error('Indica DATOS_CARGA, JWT_SECRET y una base local desechable');
const db=new pg.Client({connectionString:url});
await db.connect();
try {
  const {rows:[u]}=await db.query("SELECT id,revision FROM usuarios WHERE email='carga@sifitur.test' AND activo AND rol='COORDINADOR'");
  if(!u)throw new Error('Prepara la cuenta sintética carga@sifitur.test desde la API');
  await db.query('BEGIN');
  await db.query(`
    INSERT INTO prestadores(ruc,razon,nombre,correo,categoria,direccion,distrito,latitud,longitud,formal,verificacion)
    SELECT lpad((20350000000+i)::text,11,'0'),'Establecimiento de prueba','Laboratorio '||i,
      'sintetico@sifitur.test','Hospedaje','Datos locales','Ayacucho',-13.16,-74.22,true,'VERIFICADO'
    FROM generate_series(1,1200) i ON CONFLICT (ruc,nombre) DO NOTHING
  `);
  await db.query("UPDATE revision_publica SET revision=revision+1 WHERE id");
  const {rows:[local]}=await db.query("SELECT id FROM prestadores WHERE nombre='Local nominal reservado' AND formal");
  if(!local)throw new Error('Prepara el local nominal y sus tres documentos');
  await db.query('COMMIT');
  const token=new JwtService({secret:clave}).sign({sub:u.id,revision:u.revision},{expiresIn:'60m'});
  await writeFile(ruta,JSON.stringify({prestadorId:local.id,token})+'\n',{mode:0o600});
} finally { await db.end(); }
