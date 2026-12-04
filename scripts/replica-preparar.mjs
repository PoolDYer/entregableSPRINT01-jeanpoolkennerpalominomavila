import { execFileSync } from 'node:child_process';

const compose=(args,opciones={})=>execFileSync('docker',['compose','-p','sifitur-sdd',...args],{encoding:'utf8',windowsHide:true,...opciones});
const sql="DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='replicador') THEN CREATE ROLE replicador LOGIN REPLICATION PASSWORD 'replica_laboratorio'; END IF; END $$;";
compose(['exec','-T','postgres','psql','-U','sifitur','-d','sifitur','-v','ON_ERROR_STOP=1','-c',sql]);
const regla=`set -eu
linea="host replication replicador samenet scram-sha-256"
if ! grep -Fqx "$linea" "$PGDATA/pg_hba.conf"; then
  printf '%s\\n' "$linea" >> "$PGDATA/pg_hba.conf"
fi
psql -U sifitur -d sifitur -c 'SELECT pg_reload_conf()'
`;
compose(['exec','-T','postgres','sh'],{input:regla});
compose(['-f','compose.yml','-f','compose.replica.yml','up','-d','--wait','replica'],{stdio:'inherit'});
