ALTER TABLE prestadores ADD COLUMN generacion_verificacion uuid NOT NULL DEFAULT gen_random_uuid();

CREATE TABLE validaciones_padron (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id uuid NOT NULL REFERENCES prestadores(id),
  generacion uuid NOT NULL,
  ruc text NOT NULL,
  intentos integer NOT NULL DEFAULT 0 CHECK (intentos BETWEEN 0 AND 3),
  siguiente timestamptz NOT NULL DEFAULT now(),
  estado text NOT NULL DEFAULT 'PENDIENTE' CHECK(estado IN('PENDIENTE','VERIFICADO','REVISION','OBSOLETO')),
  UNIQUE(prestador_id,generacion)
);
CREATE INDEX validaciones_padron_pendientes ON validaciones_padron (siguiente) WHERE estado='PENDIENTE';
