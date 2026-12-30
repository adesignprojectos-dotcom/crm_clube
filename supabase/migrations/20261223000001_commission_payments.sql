CREATE TABLE IF NOT EXISTS public.commission_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  partner_contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  sale_id uuid REFERENCES public.sales(id) ON DELETE SET NULL,
  amount numeric(14, 2) NOT NULL,
  payment_date date NOT NULL,
  method text NOT NULL DEFAULT 'transferencia',
  reference text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  paid_by_member_id uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commission_payments_ws_partner ON public.commission_payments(workspace_id, partner_contact_id);
CREATE INDEX IF NOT EXISTS idx_commission_payments_ws_date ON public.commission_payments(workspace_id, payment_date DESC);

ALTER TABLE public.commission_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.commission_payments FROM anon, authenticated;
CREATE POLICY deny_direct_api_access ON public.commission_payments FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.commission_payments TO service_role;
