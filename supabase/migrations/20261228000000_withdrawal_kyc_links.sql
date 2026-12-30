-- Links públicos de preenchimento dos dados do primeiro saque (secções A-D).
-- O parceiro recebe um token único (válido 7 dias, um único uso) e preenche
-- os dados sem conta/login. Só o hash SHA-256 do token é guardado; o token
-- bruto é devolvido uma única vez ao staff, no momento da geração.
-- O acesso faz-se apenas pelo servidor (service_role), nunca directo do browser.

CREATE TABLE IF NOT EXISTS public.withdrawal_kyc_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  withdrawal_id uuid NOT NULL REFERENCES public.commission_withdrawals(id) ON DELETE CASCADE,
  partner_contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_by_member_id uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_withdrawal_kyc_links_withdrawal
  ON public.withdrawal_kyc_links(withdrawal_id, created_at DESC);

-- No máximo um link activo (não consumido nem revogado) por requisição.
CREATE UNIQUE INDEX IF NOT EXISTS uq_withdrawal_kyc_links_active
  ON public.withdrawal_kyc_links(withdrawal_id)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;

ALTER TABLE public.withdrawal_kyc_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.withdrawal_kyc_links FROM anon, authenticated;
DROP POLICY IF EXISTS deny_direct_api_access ON public.withdrawal_kyc_links;
CREATE POLICY deny_direct_api_access ON public.withdrawal_kyc_links FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.withdrawal_kyc_links TO service_role;
