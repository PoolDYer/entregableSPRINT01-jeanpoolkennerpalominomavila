CREATE TABLE usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, nombre text NOT NULL,
  clave text NOT NULL, rol text NOT NULL CHECK (rol IN ('ADMIN_TI','COORDINADOR','INSPECTOR','PRESTADOR')),
  activo boolean NOT NULL DEFAULT true, revision integer NOT NULL DEFAULT 0, prestador_id uuid
);
CREATE TABLE sesiones (
  hash text PRIMARY KEY, usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  vence timestamptz NOT NULL, revision integer NOT NULL
);
CREATE TABLE recuperaciones (
  hash text PRIMARY KEY, usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, vence timestamptz NOT NULL
);
CREATE TABLE prestadores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ruc text NOT NULL CHECK (ruc ~ '^[0-9]{11}$'),
  razon text NOT NULL, nombre text NOT NULL, correo text NOT NULL, categoria text NOT NULL,
  direccion text NOT NULL, distrito text NOT NULL, latitud double precision NOT NULL, longitud double precision NOT NULL,
  formal boolean NOT NULL DEFAULT false, verificacion text NOT NULL DEFAULT 'PENDIENTE',
  antecedentes jsonb NOT NULL DEFAULT '{}', actualizado timestamptz NOT NULL DEFAULT now(), UNIQUE(ruc,nombre)
);
ALTER TABLE usuarios ADD FOREIGN KEY (prestador_id) REFERENCES prestadores(id);
CREATE INDEX directorio_idx ON prestadores (nombre) WHERE formal;
CREATE TABLE documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), prestador_id uuid NOT NULL REFERENCES prestadores(id),
  tipo text NOT NULL CHECK(tipo IN ('LICENCIA','ITSE','REGISTRO')), numero text NOT NULL,
  vence date NOT NULL, estado text NOT NULL DEFAULT 'VIGENTE', UNIQUE(prestador_id,tipo,numero)
);
CREATE INDEX documentos_prestador_vencimiento_idx ON documentos (prestador_id,vence);
CREATE TABLE revisiones (dia date PRIMARY KEY);
CREATE TABLE avisos (
  destinatario uuid REFERENCES usuarios(id), documento uuid REFERENCES documentos(id), vence date,
  PRIMARY KEY(destinatario,documento,vence)
);
CREATE TABLE operativos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nombre text NOT NULL,
  inicio timestamptz NOT NULL, fin timestamptz NOT NULL CHECK(fin>inicio), poligono jsonb NOT NULL
);
CREATE TABLE rutas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operativo_id uuid NOT NULL REFERENCES operativos(id),
  inspector_id uuid NOT NULL REFERENCES usuarios(id), prestadores uuid[] NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK(version>0), UNIQUE(operativo_id,inspector_id)
);
CREATE TABLE inspecciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operacion uuid UNIQUE NOT NULL, prestador_id uuid NOT NULL REFERENCES prestadores(id),
  inspector_id uuid NOT NULL REFERENCES usuarios(id), ruta_id uuid NOT NULL REFERENCES rutas(id), version integer NOT NULL,
  formulario jsonb NOT NULL, foto uuid NOT NULL, firma uuid NOT NULL, huella text NOT NULL,
  estado text NOT NULL DEFAULT 'BORRADOR', acta_objeto text, acta_hash text, plazo timestamptz, fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inspecciones_prestador_idx ON inspecciones (prestador_id, fecha);
CREATE TABLE evidencias (
  id uuid PRIMARY KEY, prestador_id uuid NOT NULL REFERENCES prestadores(id), autor uuid NOT NULL REFERENCES usuarios(id),
  tipo text NOT NULL CHECK(tipo IN ('FOTO','FIRMA','DESCARGO')), mime text NOT NULL,
  objeto text NOT NULL UNIQUE, sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'), bytes integer NOT NULL CHECK(bytes>0),
  inspeccion_id uuid REFERENCES inspecciones(id), fecha timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE inspecciones ADD FOREIGN KEY (foto) REFERENCES evidencias(id), ADD FOREIGN KEY (firma) REFERENCES evidencias(id);
CREATE TABLE descargos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), inspeccion_id uuid UNIQUE NOT NULL REFERENCES inspecciones(id),
  autor uuid NOT NULL REFERENCES usuarios(id), texto text NOT NULL, evidencia_ids uuid[] NOT NULL,
  tardio boolean NOT NULL, decision text, motivo text, revisor uuid REFERENCES usuarios(id),
  evaluado timestamptz, fecha timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE auditoria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor uuid REFERENCES usuarios(id), accion text NOT NULL,
  recurso text NOT NULL, origen text NOT NULL, correlacion text NOT NULL,
  datos jsonb NOT NULL DEFAULT '{}', fecha timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION impedir_edicion_auditoria() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'La bitacora solo admite anexos'; END;
$$;
CREATE TRIGGER auditoria_solo_anexos BEFORE UPDATE OR DELETE OR TRUNCATE ON auditoria
  FOR EACH STATEMENT EXECUTE FUNCTION impedir_edicion_auditoria();
CREATE TABLE outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tipo text NOT NULL, recurso uuid NOT NULL,
  datos jsonb NOT NULL, publicada timestamptz, procesada timestamptz,
  intentos integer NOT NULL DEFAULT 0, proxima timestamptz NOT NULL DEFAULT now(), error text,
  UNIQUE(tipo,recurso)
);
CREATE INDEX outbox_pendiente_idx ON outbox (proxima) WHERE procesada IS NULL;
