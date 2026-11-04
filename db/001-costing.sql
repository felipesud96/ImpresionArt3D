-- Primera migración incremental para PostgreSQL/Supabase.
-- NO ejecuta cambios en Google Sheets, productos ni pedidos existentes.
-- Para usar en producción, integrar con migraciones del esquema general de la app.
BEGIN;

CREATE TABLE IF NOT EXISTS printer_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  average_watts numeric(12,3) NOT NULL CHECK (average_watts > 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS electricity_tariffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clp_per_kwh numeric(14,4) NOT NULL CHECK (clp_per_kwh > 0),
  effective_from timestamptz NOT NULL UNIQUE,
  note text,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS electricity_tariffs_effective_idx
  ON electricity_tariffs (effective_from DESC);

-- El snapshot guarda los insumos tal como eran al confirmar el pedido.
-- La integración deberá usar una transacción que inserte pedido y snapshot juntos.
CREATE TABLE IF NOT EXISTS order_cost_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_external_key text NOT NULL UNIQUE,
  product_code text NOT NULL,
  units integer NOT NULL CHECK (units > 0),
  filament_clp_per_unit numeric(14,2) NOT NULL CHECK (filament_clp_per_unit >= 0),
  packaging_clp_per_unit numeric(14,2) NOT NULL CHECK (packaging_clp_per_unit >= 0),
  electricity_clp_per_unit numeric(14,2) NOT NULL CHECK (electricity_clp_per_unit >= 0),
  manufacturing_clp_per_unit numeric(14,2) NOT NULL CHECK (manufacturing_clp_per_unit >= 0),
  manufacturing_clp_total numeric(14,2) NOT NULL CHECK (manufacturing_clp_total >= 0),
  calculation_version integer NOT NULL DEFAULT 1,
  inputs_json jsonb NOT NULL,
  locked_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
