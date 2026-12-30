ALTER TABLE public.communication_logs
  ADD COLUMN IF NOT EXISTS approach text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS response_at timestamptz,
  ADD COLUMN IF NOT EXISTS next_steps text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS daily_report_id uuid,
  ADD COLUMN IF NOT EXISTS member_id uuid;

CREATE TABLE IF NOT EXISTS public.partner_daily_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.workspace_members(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  status text NOT NULL DEFAULT 'submetido' CHECK (status IN ('submetido', 'aprovado', 'devolvido')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by_member_id uuid REFERENCES public.workspace_members(id) ON DELETE SET NULL,
  review_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, member_id, work_date)
);

ALTER TABLE public.communication_logs
  ADD CONSTRAINT communication_logs_daily_report_id_fk
  FOREIGN KEY (daily_report_id) REFERENCES public.partner_daily_reports(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.workspace_members(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  lunch_started_at timestamptz,
  lunch_ended_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_partner_daily_reports_ws_date ON public.partner_daily_reports(workspace_id, work_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_records_ws_member_date ON public.attendance_records(workspace_id, member_id, work_date DESC);
CREATE INDEX IF NOT EXISTS idx_communication_logs_daily_report ON public.communication_logs(daily_report_id);

ALTER TABLE public.partner_daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_daily_reports, public.attendance_records FROM anon, authenticated;
CREATE POLICY deny_direct_api_access ON public.partner_daily_reports FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY deny_direct_api_access ON public.attendance_records FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partner_daily_reports, public.attendance_records TO service_role;
