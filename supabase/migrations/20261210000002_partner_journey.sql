ALTER TABLE public.contact_relationships
  ADD COLUMN IF NOT EXISTS journey_stage text NOT NULL DEFAULT 'cadastrar',
  ADD COLUMN IF NOT EXISTS registration_validated boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS integration_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS preparation_completed boolean NOT NULL DEFAULT false;

UPDATE public.contact_relationships
SET journey_stage = 'validar_migracao'
WHERE relationship_type = 'parceiro';

UPDATE public.contact_relationships
SET journey_stage = 'cadastrar'
WHERE relationship_type = 'potencial_parceiro';
