-- Ejecutar UNA VEZ en el editor SQL de Supabase, dentro de tu proyecto privado.
-- La app usa la clave service_role SOLO desde el servidor, nunca en el navegador.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pive_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id=1),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision>0),
  payload jsonb NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pive_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pive_state FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.pive_state TO service_role;
COMMENT ON TABLE public.pive_state IS 'Estado transitorio del gestor 3D. Incluye datos personales. Acceso exclusivo al backend.';
COMMIT;
