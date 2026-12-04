import pg from 'pg';
import { JwtService } from '@nestjs/jwt';
import { writeFile } from 'node:fs/promises';

const ruta=process.env.DATOS_CARGA;
const clave=process.env.JWT_SECRET;
const contrasena=process.env.ADMIN_PASSWORD;
const origen=process.env.API_URL??'http://127.0.0.1:3400';
const url=process.env.DATABASE_URL??'postgres://sifitur:desarrollo@127.0.0.1:55433/sifitur';
if(!ruta||!clave||!contrasena||!['localhost','127.0.0.1'].includes(new URL(url).hostname)||!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origen)) {
  throw new Error('Indica DATOS_CARGA, ADMIN_PASSWORD, JWT_SECRET y una API y base locales');
}
const db=new pg.Client({connectionString:url});
const email='carga@sifitur.test';
const nombre='Local nominal reservado';

async function post(ruta,datos,token){
  const respuesta=await fetch(origen+'/api/v1'+ruta,{
    method:'POST',
    headers:{'Content-Type':'application/json',...(token&&{Authorization:'Bearer '+token})},
    body:JSON.stringify(datos),
  });
  if(!respuesta.ok)throw Error('No se pudo preparar '+ruta+' ('+respuesta.status+')');
  return respuesta.json();
}
const buscar=async()=> (await db.query('SELECT id,formal FROM prestadores WHERE nombre=$1',[nombre])).rows[0];

await db.connect();
try {
  let {rows:[usuario]}=await db.query("SELECT id,revision FROM usuarios WHERE email=$1 AND activo AND rol='COORDINADOR'",[email]);
  if(!usuario){
    const admin=await post('/auth/login',{email:'admin@sifitur.test',clave:contrasena});
    await post('/usuarios',{email,nombre:'Coordinador de carga',rol:'COORDINADOR',clave:contrasena},admin.acceso);
    usuario=(await db.query('SELECT id,revision FROM usuarios WHERE email=$1',[email])).rows[0];
  }
  const token=new JwtService({secret:clave}).sign({sub:usuario.id,revision:usuario.revision},{expiresIn:'60m'});
  let local=await buscar();
  if(!local){
    local=await post('/prestadores',{ruc:'20100000102',razon:'Datos de carga',nombre,correo:email,categoria:'Hospedaje',direccion:'Huamanga',distrito:'Ayacucho',latitud:-13.16,longitud:-74.22},token);
  }
  if(!local.formal){
    for(const tipo of ['LICENCIA','ITSE','REGISTRO'])await post('/prestadores/'+local.id+'/documentos',{tipo,numero:'CARGA',vence:'2030-06-20'},token);
    await post('/prestadores/'+local.id+'/formalidad',{formal:true},token);
  }
  await db.query('BEGIN');
  await db.query(`
    WITH creados AS (
      INSERT INTO prestadores(ruc,razon,nombre,correo,categoria,direccion,distrito,latitud,longitud,formal,verificacion)
      SELECT lpad((20350000000+i)::text,11,'0'),'Establecimiento de prueba','Laboratorio '||i,
        'sintetico@sifitur.test','Hospedaje','Datos locales','Ayacucho',-13.16,-74.22,true,'VERIFICADO'
      FROM generate_series(1,1200) i ON CONFLICT (ruc,nombre) DO NOTHING
      RETURNING id
    )
    INSERT INTO documentos(prestador_id,tipo,numero,vence,estado)
    SELECT creados.id,tipo,'CARGA','2030-06-20','VIGENTE'
    FROM creados CROSS JOIN unnest(ARRAY['LICENCIA','ITSE','REGISTRO']) t(tipo)
  `);
  await db.query('UPDATE revision_publica SET revision=revision+1 WHERE id');
  await db.query('COMMIT');
  await writeFile(ruta,JSON.stringify({prestadorId:local.id,token})+'\n',{mode:0o600});
} finally {
  await db.end();
}
