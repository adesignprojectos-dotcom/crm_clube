-- Requisições de saque de comissão de parceiros.
-- Ciclo em 3 fases: pendente (requisição simples, aguarda pagamento)
-- -> validada (dados A-D completos na fase pré-pagamento; NÃO é pagamento)
-- -> paga (pagamento efectivamente feito e confirmado com comprovativo;
-- gera uma linha em commission_payments). Ou cancelada.

CREATE TABLE IF NOT EXISTS public.commission_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  partner_contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  available_balance_at_request numeric(14, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'validada', 'paga', 'cancelada')),
  is_first_withdrawal boolean NOT NULL DEFAULT false,
  request_date date NOT NULL DEFAULT CURRENT_DATE,
  requested_by_member_id uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  -- A. Identificação pessoal (snapshot)
  full_name_identity text NOT NULL DEFAULT '',
  birth_date date,
  bi_number text NOT NULL DEFAULT '',
  bi_issue_date date,
  bi_expiry_date date,
  province text NOT NULL DEFAULT '',
  municipality text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  -- B. Contactos (snapshot)
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  -- C. Recebimento (snapshot)
  payout_method text NOT NULL DEFAULT 'transferencia' CHECK (payout_method IN ('transferencia', 'multicaixa_express')),
  account_holder text NOT NULL DEFAULT '',
  bank_name text NOT NULL DEFAULT '',
  account_number text NOT NULL DEFAULT '',
  iban text NOT NULL DEFAULT '',
  multicaixa_phone text NOT NULL DEFAULT '',
  -- D. Confirmação e autorização
  bi_document_name text NOT NULL DEFAULT '',
  bi_document_data_url text NOT NULL DEFAULT '',
  truth_confirmed boolean NOT NULL DEFAULT false,
  terms_accepted boolean NOT NULL DEFAULT false,
  -- Confirmação do pagamento
  payment_date date,
  payment_reference text NOT NULL DEFAULT '',
  payment_method text NOT NULL DEFAULT 'transferencia',
  payment_proof_name text NOT NULL DEFAULT '',
  payment_proof_data_url text NOT NULL DEFAULT '',
  associated_sale_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  confirmed_by_member_id uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  commission_payment_id uuid REFERENCES public.commission_payments(id) ON DELETE SET NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commission_withdrawals_ws_partner
  ON public.commission_withdrawals(workspace_id, partner_contact_id);
CREATE INDEX IF NOT EXISTS idx_commission_withdrawals_ws_status
  ON public.commission_withdrawals(workspace_id, status, created_at DESC);

ALTER TABLE public.commission_withdrawals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.commission_withdrawals FROM anon, authenticated;
DROP POLICY IF EXISTS deny_direct_api_access ON public.commission_withdrawals;
CREATE POLICY deny_direct_api_access ON public.commission_withdrawals FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.commission_withdrawals TO service_role;
