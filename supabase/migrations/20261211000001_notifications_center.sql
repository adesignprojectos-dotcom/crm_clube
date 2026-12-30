-- Notification ownership, preferences, durable push delivery and workspace timezone.
ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Africa/Luanda';

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS recipient_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS dedupe_key text;

-- Preserve the existing shared inbox by copying each legacy row to every active member.
DO $$
DECLARE
  old_notification record;
  recipient record;
  assigned_original boolean;
BEGIN
  FOR old_notification IN
    SELECT * FROM public.notifications WHERE recipient_user_id IS NULL
  LOOP
    assigned_original := false;
    FOR recipient IN
      SELECT au.id AS user_id
      FROM public.workspace_members wm
      JOIN public.users u ON u.id = wm.user_id
      JOIN auth.users au ON au.id::text = u.uid
      WHERE wm.workspace_id = old_notification.workspace_id
        AND wm.status = 'ativo'
        AND wm.user_id IS NOT NULL
      ORDER BY wm.created_at, wm.id
    LOOP
      IF NOT assigned_original THEN
        UPDATE public.notifications
        SET recipient_user_id = recipient.user_id,
            dedupe_key = COALESCE(dedupe_key, 'legacy:' || old_notification.id::text)
        WHERE id = old_notification.id;
        assigned_original := true;
      ELSE
        INSERT INTO public.notifications (
          workspace_id, recipient_user_id, title, message, category,
          link_module, link_record_id, is_read, created_at, dedupe_key
        ) VALUES (
          old_notification.workspace_id, recipient.user_id, old_notification.title,
          old_notification.message, old_notification.category, old_notification.link_module,
          old_notification.link_record_id, old_notification.is_read, old_notification.created_at,
          'legacy:' || old_notification.id::text
        );
      END IF;
    END LOOP;
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
  ON public.notifications (recipient_user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_unread
  ON public.notifications (workspace_id, recipient_user_id, created_at DESC)
  WHERE is_read = false;
CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_recipient_dedupe
  ON public.notifications (workspace_id, recipient_user_id, dedupe_key);
CREATE INDEX IF NOT EXISTS idx_tasks_workspace_due_status
  ON public.tasks (workspace_id, due_date, status);
CREATE INDEX IF NOT EXISTS idx_leads_workspace_follow_up
  ON public.leads (workspace_id, follow_up_date);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL,
  push_enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, category)
);

CREATE TABLE IF NOT EXISTS public.notification_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth_secret text NOT NULL,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notification_push_subscriptions_user
  ON public.notification_push_subscriptions (user_id);

CREATE TABLE IF NOT EXISTS public.notification_push_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES public.notification_push_subscriptions(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'processando', 'enviada', 'falhou')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  last_error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id, subscription_id)
);
CREATE INDEX IF NOT EXISTS idx_notification_push_deliveries_pending
  ON public.notification_push_deliveries (next_attempt_at, created_at)
  WHERE status = 'pendente';

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_push_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.notification_preferences, public.notification_push_subscriptions,
  public.notification_push_deliveries FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_preferences,
  public.notification_push_subscriptions, public.notification_push_deliveries TO service_role;

-- Realtime may read only rows materialized for the authenticated recipient.
GRANT SELECT ON TABLE public.notifications TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.notifications FROM anon, authenticated;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications'
      AND policyname = 'notifications_recipient_select'
  ) THEN
    CREATE POLICY notifications_recipient_select ON public.notifications
      FOR SELECT TO authenticated
      USING (recipient_user_id = (SELECT auth.uid()));
  END IF;
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
    ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO service_role;
