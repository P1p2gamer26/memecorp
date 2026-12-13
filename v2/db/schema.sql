-- Esquema de la V2. Lo aplica el rol puerta_migrator (dueño de las tablas). La aplicación usa puerta_app, con privilegios mínimos.

CREATE TABLE IF NOT EXISTS decision_log (
  seq        bigserial PRIMARY KEY,
  id         uuid NOT NULL UNIQUE,
  type       text NOT NULL CHECK (type IN ('ENGINE_DECISION', 'HUMAN_REVIEW', 'RULE_PROPOSAL', 'RULE_APPROVAL')),
  created_at timestamptz NOT NULL,
  parent_id  uuid,
  payload    jsonb NOT NULL,
  prev_hash  text NOT NULL,
  hash       text NOT NULL UNIQUE
);

CREATE OR REPLACE FUNCTION decision_log_reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'decision_log es de solo inserción: % no está permitido', TG_OP;
END $$;

DROP TRIGGER IF EXISTS decision_log_no_update ON decision_log;
CREATE TRIGGER decision_log_no_update BEFORE UPDATE OR DELETE ON decision_log FOR EACH ROW EXECUTE FUNCTION decision_log_reject_mutation();
DROP TRIGGER IF EXISTS decision_log_no_truncate ON decision_log;
CREATE TRIGGER decision_log_no_truncate BEFORE TRUNCATE ON decision_log FOR EACH STATEMENT EXECUTE FUNCTION decision_log_reject_mutation();

CREATE TABLE IF NOT EXISTS reviewers (
  id   text PRIMARY KEY,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('reviewer', 'lawyer'))
);

CREATE TABLE IF NOT EXISTS cases (
  code              text PRIMARY KEY,
  decision_id       uuid NOT NULL,
  state             text NOT NULL CHECK (state IN ('PENDING_REVIEW', 'IN_REVIEW', 'RESOLVED', 'REFERRED')),
  reason            text NOT NULL,
  urgent            boolean NOT NULL DEFAULT false,
  eta_hours         integer NOT NULL,
  channel           text CHECK (channel IN ('llamada', 'whatsapp', 'correo', 'presencial')),
  consent_relato    boolean NOT NULL DEFAULT false,
  relato_enc        bytea,
  relato_expires_at timestamptz,
  assigned_to       text REFERENCES reviewers(id),
  resolution        jsonb,
  uncertainty_cause text CHECK (uncertainty_cause IN ('EXTRACTION_ERROR', 'MISSING_QUESTION', 'COVERAGE_GAP', 'OUT_OF_SCOPE')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- El contacto vive aparte del caso y cifrado; se borra al cerrar el caso.
CREATE TABLE IF NOT EXISTS contacts (
  case_code   text PRIMARY KEY REFERENCES cases(code) ON DELETE CASCADE,
  contact_enc bytea NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS access_log (
  seq         bigserial PRIMARY KEY,
  reviewer_id text NOT NULL,
  case_code   text,
  action      text NOT NULL,
  at          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rule_drafts (
  id          uuid PRIMARY KEY,
  case_code   text REFERENCES cases(code),
  proposed_by text NOT NULL REFERENCES reviewers(id),
  rule        jsonb NOT NULL,
  validations jsonb NOT NULL,
  status      text NOT NULL CHECK (status IN ('draft', 'approved', 'rejected')),
  decided_by  text REFERENCES reviewers(id),
  decided_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (decided_by IS NULL OR decided_by <> proposed_by)
);

CREATE TABLE IF NOT EXISTS bench_from_review (
  id         bigserial PRIMARY KEY,
  case_code  text NOT NULL,
  test_case  jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM puerta_app;
GRANT SELECT, INSERT ON decision_log TO puerta_app;
REVOKE UPDATE, DELETE, TRUNCATE ON decision_log FROM puerta_app;
GRANT SELECT ON reviewers TO puerta_app;
GRANT SELECT, INSERT, UPDATE ON cases TO puerta_app;
GRANT SELECT, INSERT, DELETE ON contacts TO puerta_app;
GRANT SELECT, INSERT ON access_log TO puerta_app;
GRANT SELECT, INSERT, UPDATE ON rule_drafts TO puerta_app;
GRANT SELECT, INSERT ON bench_from_review TO puerta_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO puerta_app;

INSERT INTO reviewers (id, name, role) VALUES
  ('revisora-1', 'Revisora de prueba', 'reviewer'),
  ('abogado-a', 'Abogado de prueba A', 'lawyer'),
  ('abogado-b', 'Abogada de prueba B', 'lawyer')
ON CONFLICT (id) DO NOTHING;
