CREATE TABLE prestador_historial (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  prestador_id uuid NOT NULL REFERENCES prestadores(id),
  datos jsonb NOT NULL, cambiado timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE revision_publica (id boolean PRIMARY KEY DEFAULT true CHECK(id), revision bigint NOT NULL DEFAULT 0);
INSERT INTO revision_publica DEFAULT VALUES;
CREATE INDEX documentos_vencimiento_idx ON documentos (vence);
