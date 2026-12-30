-- SCI CRM: setup completo e aditivo para Supabase SQL Editor.
-- Cria as 33 tabelas CRM ausentes e preserva as tabelas e os dados já existentes.
-- Inclui campos da jornada de parceiros, permissões do service_role e o bucket das fotos de perfil.
-- Não cria os esquemas internos geridos pelo Supabase Auth.

CREATE TABLE IF NOT EXISTS public."audience_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '',
	"sectors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"company_sizes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"job_titles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"locations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"target_relationship_group" text DEFAULT 'todos',
	"criteria_notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"actor_member_id" uuid,
	"actor_email" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text DEFAULT '',
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."communication_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid,
	"lead_id" uuid,
	"opportunity_id" uuid,
	"relationship_id" uuid,
	"referral_id" uuid,
	"script_id" uuid,
	"channel" text NOT NULL,
	"direction" text DEFAULT 'saida' NOT NULL,
	"subject" text DEFAULT '',
	"summary" text NOT NULL,
	"outcome" text DEFAULT 'neutro' NOT NULL,
	"member_id" uuid,
	"occurred_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"trade_name" text NOT NULL,
	"legal_name" text DEFAULT '',
	"nif" text DEFAULT '',
	"sector" text DEFAULT '',
	"size" text DEFAULT 'pequena',
	"website" text DEFAULT '',
	"email" text DEFAULT '',
	"phone" text DEFAULT '',
	"address" text DEFAULT '',
	"province" text DEFAULT '',
	"municipality" text DEFAULT '',
	"country" text DEFAULT 'Angola',
	"description" text DEFAULT '',
	"notes" text DEFAULT '',
	"source" text DEFAULT '',
	"owner_member_id" uuid,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."contact_companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"role_type" text DEFAULT 'decisor' NOT NULL,
	"job_title" text DEFAULT '',
	"is_primary" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."contact_relationships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"company_id" uuid,
	"relationship_type" text DEFAULT 'cliente' NOT NULL,
	"status" text DEFAULT 'activo' NOT NULL,
	"source" text DEFAULT '',
	"owner_member_id" uuid,
	"next_action" text DEFAULT '',
	"notes" text DEFAULT '',
	"joined_at" text DEFAULT '',
	"activated_at" text DEFAULT '',
	"training_completed" boolean DEFAULT false NOT NULL,
	"training_notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"phone" text DEFAULT '',
	"whatsapp" text DEFAULT '',
	"email" text DEFAULT '',
	"address" text DEFAULT '',
	"province" text DEFAULT '',
	"municipality" text DEFAULT '',
	"country" text DEFAULT 'Angola',
	"profession" text DEFAULT '',
	"job_title" text DEFAULT '',
	"sector" text DEFAULT '',
	"source" text DEFAULT '',
	"interests" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text DEFAULT '',
	"next_action" text DEFAULT '',
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"owner_member_id" uuid,
	"archived" boolean DEFAULT false NOT NULL,
	"last_interaction_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"title" text NOT NULL,
	"metric_key" text NOT NULL,
	"scope" text DEFAULT 'individual' NOT NULL,
	"owner_member_id" uuid,
	"partner_contact_id" uuid,
	"team_name" text DEFAULT '',
	"target_value" numeric(14, 2) DEFAULT '0' NOT NULL,
	"period_start" text NOT NULL,
	"period_end" text NOT NULL,
	"status" text DEFAULT 'activa' NOT NULL,
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."intelligence_recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"rec_type" text NOT NULL,
	"context_type" text NOT NULL,
	"context_id" text NOT NULL,
	"title" text NOT NULL,
	"reason" text NOT NULL,
	"supporting_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"suggested_action" text NOT NULL,
	"priority" text DEFAULT 'media' NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"outcome" text,
	"outcome_notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp
);

CREATE TABLE IF NOT EXISTS public."lead_score_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"lead_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"score_band" text NOT NULL,
	"breakdown" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reason" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"company_id" uuid,
	"campaign_id" uuid,
	"referred_by_contact_id" uuid,
	"source" text DEFAULT '',
	"segment" text DEFAULT '',
	"identified_need" text DEFAULT '',
	"product_interest_id" uuid,
	"investment_capacity" text DEFAULT 'nao_avaliada' NOT NULL,
	"decision_authority" text DEFAULT 'desconhecida' NOT NULL,
	"interest_level" text DEFAULT 'medio' NOT NULL,
	"readiness" text DEFAULT 'curto_prazo' NOT NULL,
	"status" text DEFAULT 'novo' NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"score_band" text DEFAULT 'Baixa prioridade' NOT NULL,
	"score_breakdown" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"qualification_notes" text DEFAULT '',
	"owner_member_id" uuid,
	"next_action" text DEFAULT '',
	"follow_up_date" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"category" text DEFAULT 'alerta' NOT NULL,
	"link_module" text DEFAULT 'dashboard',
	"link_record_id" text DEFAULT '',
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."objections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL,
	"possible_reason" text DEFAULT '',
	"diagnostic_questions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recommended_response" text NOT NULL,
	"arguments_list" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"next_step" text DEFAULT '',
	"product_id" uuid,
	"persona_id" uuid,
	"stage_name" text DEFAULT '',
	"usage_count" integer DEFAULT 0 NOT NULL,
	"success_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."opportunities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"lead_id" uuid,
	"contact_id" uuid NOT NULL,
	"company_id" uuid,
	"relationship_id" uuid,
	"referred_by_contact_id" uuid,
	"pipeline_id" uuid NOT NULL,
	"stage_id" uuid NOT NULL,
	"potential_value" numeric(14, 2) DEFAULT '0' NOT NULL,
	"probability" integer DEFAULT 25 NOT NULL,
	"expected_close_date" text DEFAULT '',
	"owner_member_id" uuid,
	"notes" text DEFAULT '',
	"loss_reason" text DEFAULT '',
	"status" text DEFAULT 'aberta' NOT NULL,
	"last_movement_at" timestamp DEFAULT now() NOT NULL,
	"last_interaction_at" timestamp DEFAULT now(),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."opportunity_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"opportunity_id" uuid NOT NULL,
	"from_stage_id" uuid,
	"to_stage_id" uuid NOT NULL,
	"from_stage_name" text DEFAULT '',
	"to_stage_name" text NOT NULL,
	"changed_by_member_id" uuid,
	"note" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."opportunity_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"opportunity_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price" numeric(14, 2) DEFAULT '0' NOT NULL
);

CREATE TABLE IF NOT EXISTS public."payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"payment_date" text NOT NULL,
	"method" text DEFAULT 'transferencia' NOT NULL,
	"reference" text DEFAULT '',
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."personas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"summary" text DEFAULT '',
	"target_sector" text DEFAULT '',
	"company_size" text DEFAULT '',
	"typical_job_title" text DEFAULT '',
	"origin_type" text DEFAULT 'manual' NOT NULL,
	"confirmed_attributes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hypothesis_attributes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pain_points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"goals" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preferred_channels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"objections_common" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"segment_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"confidence_score" integer DEFAULT 50 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."pipeline_stages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"pipeline_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"probability" integer DEFAULT 20 NOT NULL,
	"stage_type" text DEFAULT 'aberta' NOT NULL,
	"required_rules" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"color" text DEFAULT '#172B4D',
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."pipelines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"objective" text DEFAULT 'vendas' NOT NULL,
	"description" text DEFAULT '',
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text DEFAULT '',
	"category" text DEFAULT 'Geral',
	"business_area" text DEFAULT '',
	"item_type" text DEFAULT 'servico' NOT NULL,
	"description" text DEFAULT '',
	"price" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cost" numeric(14, 2) DEFAULT '0' NOT NULL,
	"currency" text DEFAULT 'AOA' NOT NULL,
	"status" text DEFAULT 'activo' NOT NULL,
	"commercial_conditions" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."proposal_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"proposal_id" uuid NOT NULL,
	"product_id" uuid,
	"description" text NOT NULL,
	"item_type" text DEFAULT 'servico' NOT NULL,
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_price" numeric(14, 2) DEFAULT '0' NOT NULL
);

CREATE TABLE IF NOT EXISTS public."proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"proposal_number" text NOT NULL,
	"title" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"parent_proposal_id" uuid,
	"contact_id" uuid NOT NULL,
	"company_id" uuid,
	"opportunity_id" uuid,
	"status" text DEFAULT 'rascunho' NOT NULL,
	"valid_until" text DEFAULT '',
	"discount_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"subtotal" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"currency" text DEFAULT 'AOA' NOT NULL,
	"conditions" text DEFAULT '',
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."prospecting_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"objective" text DEFAULT '',
	"target_audience" text DEFAULT '',
	"segment_id" uuid,
	"persona_id" uuid,
	"target_relationship_group" text DEFAULT 'todos',
	"strategy" text DEFAULT '',
	"channel" text DEFAULT 'WhatsApp',
	"source_notes" text DEFAULT '',
	"start_date" text DEFAULT '',
	"end_date" text DEFAULT '',
	"status" text DEFAULT 'activa' NOT NULL,
	"identified_count" integer DEFAULT 0 NOT NULL,
	"approached_count" integer DEFAULT 0 NOT NULL,
	"responses_count" integer DEFAULT 0 NOT NULL,
	"leads_generated_count" integer DEFAULT 0 NOT NULL,
	"opportunities_count" integer DEFAULT 0 NOT NULL,
	"sales_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."referrals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"partner_contact_id" uuid NOT NULL,
	"client_contact_id" uuid NOT NULL,
	"lead_id" uuid,
	"opportunity_id" uuid,
	"sale_id" uuid,
	"owner_member_id" uuid,
	"referral_date" text NOT NULL,
	"stage_status" text DEFAULT 'indicado' NOT NULL,
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."sale_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"product_id" uuid,
	"description" text NOT NULL,
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_price" numeric(14, 2) DEFAULT '0' NOT NULL
);

CREATE TABLE IF NOT EXISTS public."sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"sale_number" text NOT NULL,
	"contact_id" uuid NOT NULL,
	"company_id" uuid,
	"opportunity_id" uuid,
	"proposal_id" uuid,
	"referred_by_contact_id" uuid,
	"gross_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"discount_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"final_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"paid_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"currency" text DEFAULT 'AOA' NOT NULL,
	"sale_date" text NOT NULL,
	"owner_member_id" uuid,
	"status" text DEFAULT 'pendente' NOT NULL,
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."scoring_criteria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '',
	"max_points" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);

CREATE TABLE IF NOT EXISTS public."scripts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"objective" text DEFAULT '',
	"persona_id" uuid,
	"segment_id" uuid,
	"channel" text DEFAULT 'WhatsApp',
	"usage_context" text DEFAULT '',
	"message" text NOT NULL,
	"arguments_list" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recommended_next_step" text DEFAULT '',
	"version" integer DEFAULT 1 NOT NULL,
	"usage_count" integer DEFAULT 0 NOT NULL,
	"success_count" integer DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '',
	"task_type" text DEFAULT 'seguimento' NOT NULL,
	"due_date" text NOT NULL,
	"due_time" text DEFAULT '09:00',
	"priority" text DEFAULT 'media' NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"owner_member_id" uuid,
	"contact_id" uuid,
	"lead_id" uuid,
	"opportunity_id" uuid,
	"relationship_id" uuid,
	"referral_id" uuid,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uid" text NOT NULL,
	"email" text NOT NULL,
	"full_name" text DEFAULT 'Utilizador' NOT NULL,
	"avatar_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_uid_unique" UNIQUE("uid")
);

CREATE TABLE IF NOT EXISTS public."workspace_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" uuid,
	"invited_email" text NOT NULL,
	"full_name" text NOT NULL,
	"role" text DEFAULT 'vendedor' NOT NULL,
	"team_name" text DEFAULT '',
	"supervisor_member_id" uuid,
	"custom_permissions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'ativo' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public."workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"sector" text DEFAULT 'Serviços Empresariais' NOT NULL,
	"description" text DEFAULT '',
	"location" text DEFAULT 'Luanda, Angola',
	"currency" text DEFAULT 'AOA' NOT NULL,
	"phone" text DEFAULT '',
	"email" text DEFAULT '',
	"website" text DEFAULT '',
	"business_areas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"target_audience_config" jsonb DEFAULT '{"sectors":[],"companySizes":[],"decisionRoles":[]}'::jsonb NOT NULL,
	"strategy_config" jsonb DEFAULT '{"channels":["WhatsApp","Email","Telefone","LinkedIn","Reunião Presencial"],"qualificationNotes":"","stagnationDays":7}'::jsonb NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);

DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audience_segments_workspace_id_workspaces_id_fk' AND conrelid = 'public.audience_segments'::regclass) THEN ALTER TABLE public."audience_segments" ADD CONSTRAINT "audience_segments_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audit_logs_workspace_id_workspaces_id_fk' AND conrelid = 'public.audit_logs'::regclass) THEN ALTER TABLE public."audit_logs" ADD CONSTRAINT "audit_logs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'communication_logs_workspace_id_workspaces_id_fk' AND conrelid = 'public.communication_logs'::regclass) THEN ALTER TABLE public."communication_logs" ADD CONSTRAINT "communication_logs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'companies_workspace_id_workspaces_id_fk' AND conrelid = 'public.companies'::regclass) THEN ALTER TABLE public."companies" ADD CONSTRAINT "companies_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_companies_workspace_id_workspaces_id_fk' AND conrelid = 'public.contact_companies'::regclass) THEN ALTER TABLE public."contact_companies" ADD CONSTRAINT "contact_companies_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_companies_contact_id_contacts_id_fk' AND conrelid = 'public.contact_companies'::regclass) THEN ALTER TABLE public."contact_companies" ADD CONSTRAINT "contact_companies_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_companies_company_id_companies_id_fk' AND conrelid = 'public.contact_companies'::regclass) THEN ALTER TABLE public."contact_companies" ADD CONSTRAINT "contact_companies_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_relationships_workspace_id_workspaces_id_fk' AND conrelid = 'public.contact_relationships'::regclass) THEN ALTER TABLE public."contact_relationships" ADD CONSTRAINT "contact_relationships_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_relationships_contact_id_contacts_id_fk' AND conrelid = 'public.contact_relationships'::regclass) THEN ALTER TABLE public."contact_relationships" ADD CONSTRAINT "contact_relationships_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contacts_workspace_id_workspaces_id_fk' AND conrelid = 'public.contacts'::regclass) THEN ALTER TABLE public."contacts" ADD CONSTRAINT "contacts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'goals_workspace_id_workspaces_id_fk' AND conrelid = 'public.goals'::regclass) THEN ALTER TABLE public."goals" ADD CONSTRAINT "goals_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'intelligence_recommendations_workspace_id_workspaces_id_fk' AND conrelid = 'public.intelligence_recommendations'::regclass) THEN ALTER TABLE public."intelligence_recommendations" ADD CONSTRAINT "intelligence_recommendations_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_score_history_workspace_id_workspaces_id_fk' AND conrelid = 'public.lead_score_history'::regclass) THEN ALTER TABLE public."lead_score_history" ADD CONSTRAINT "lead_score_history_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_score_history_lead_id_leads_id_fk' AND conrelid = 'public.lead_score_history'::regclass) THEN ALTER TABLE public."lead_score_history" ADD CONSTRAINT "lead_score_history_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_workspace_id_workspaces_id_fk' AND conrelid = 'public.leads'::regclass) THEN ALTER TABLE public."leads" ADD CONSTRAINT "leads_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_contact_id_contacts_id_fk' AND conrelid = 'public.leads'::regclass) THEN ALTER TABLE public."leads" ADD CONSTRAINT "leads_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_company_id_companies_id_fk' AND conrelid = 'public.leads'::regclass) THEN ALTER TABLE public."leads" ADD CONSTRAINT "leads_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_workspace_id_workspaces_id_fk' AND conrelid = 'public.notifications'::regclass) THEN ALTER TABLE public."notifications" ADD CONSTRAINT "notifications_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'objections_workspace_id_workspaces_id_fk' AND conrelid = 'public.objections'::regclass) THEN ALTER TABLE public."objections" ADD CONSTRAINT "objections_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunities_workspace_id_workspaces_id_fk' AND conrelid = 'public.opportunities'::regclass) THEN ALTER TABLE public."opportunities" ADD CONSTRAINT "opportunities_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunities_contact_id_contacts_id_fk' AND conrelid = 'public.opportunities'::regclass) THEN ALTER TABLE public."opportunities" ADD CONSTRAINT "opportunities_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunities_pipeline_id_pipelines_id_fk' AND conrelid = 'public.opportunities'::regclass) THEN ALTER TABLE public."opportunities" ADD CONSTRAINT "opportunities_pipeline_id_pipelines_id_fk" FOREIGN KEY ("pipeline_id") REFERENCES "public"."pipelines"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunities_stage_id_pipeline_stages_id_fk' AND conrelid = 'public.opportunities'::regclass) THEN ALTER TABLE public."opportunities" ADD CONSTRAINT "opportunities_stage_id_pipeline_stages_id_fk" FOREIGN KEY ("stage_id") REFERENCES "public"."pipeline_stages"("id") ON DELETE restrict ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunity_history_workspace_id_workspaces_id_fk' AND conrelid = 'public.opportunity_history'::regclass) THEN ALTER TABLE public."opportunity_history" ADD CONSTRAINT "opportunity_history_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunity_history_opportunity_id_opportunities_id_fk' AND conrelid = 'public.opportunity_history'::regclass) THEN ALTER TABLE public."opportunity_history" ADD CONSTRAINT "opportunity_history_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunity_products_workspace_id_workspaces_id_fk' AND conrelid = 'public.opportunity_products'::regclass) THEN ALTER TABLE public."opportunity_products" ADD CONSTRAINT "opportunity_products_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'opportunity_products_opportunity_id_opportunities_id_fk' AND conrelid = 'public.opportunity_products'::regclass) THEN ALTER TABLE public."opportunity_products" ADD CONSTRAINT "opportunity_products_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_workspace_id_workspaces_id_fk' AND conrelid = 'public.payments'::regclass) THEN ALTER TABLE public."payments" ADD CONSTRAINT "payments_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_sale_id_sales_id_fk' AND conrelid = 'public.payments'::regclass) THEN ALTER TABLE public."payments" ADD CONSTRAINT "payments_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'personas_workspace_id_workspaces_id_fk' AND conrelid = 'public.personas'::regclass) THEN ALTER TABLE public."personas" ADD CONSTRAINT "personas_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pipeline_stages_workspace_id_workspaces_id_fk' AND conrelid = 'public.pipeline_stages'::regclass) THEN ALTER TABLE public."pipeline_stages" ADD CONSTRAINT "pipeline_stages_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pipeline_stages_pipeline_id_pipelines_id_fk' AND conrelid = 'public.pipeline_stages'::regclass) THEN ALTER TABLE public."pipeline_stages" ADD CONSTRAINT "pipeline_stages_pipeline_id_pipelines_id_fk" FOREIGN KEY ("pipeline_id") REFERENCES "public"."pipelines"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pipelines_workspace_id_workspaces_id_fk' AND conrelid = 'public.pipelines'::regclass) THEN ALTER TABLE public."pipelines" ADD CONSTRAINT "pipelines_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_workspace_id_workspaces_id_fk' AND conrelid = 'public.products'::regclass) THEN ALTER TABLE public."products" ADD CONSTRAINT "products_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'proposal_items_workspace_id_workspaces_id_fk' AND conrelid = 'public.proposal_items'::regclass) THEN ALTER TABLE public."proposal_items" ADD CONSTRAINT "proposal_items_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'proposal_items_proposal_id_proposals_id_fk' AND conrelid = 'public.proposal_items'::regclass) THEN ALTER TABLE public."proposal_items" ADD CONSTRAINT "proposal_items_proposal_id_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposals"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'proposals_workspace_id_workspaces_id_fk' AND conrelid = 'public.proposals'::regclass) THEN ALTER TABLE public."proposals" ADD CONSTRAINT "proposals_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'proposals_contact_id_contacts_id_fk' AND conrelid = 'public.proposals'::regclass) THEN ALTER TABLE public."proposals" ADD CONSTRAINT "proposals_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'prospecting_campaigns_workspace_id_workspaces_id_fk' AND conrelid = 'public.prospecting_campaigns'::regclass) THEN ALTER TABLE public."prospecting_campaigns" ADD CONSTRAINT "prospecting_campaigns_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'referrals_workspace_id_workspaces_id_fk' AND conrelid = 'public.referrals'::regclass) THEN ALTER TABLE public."referrals" ADD CONSTRAINT "referrals_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'referrals_partner_contact_id_contacts_id_fk' AND conrelid = 'public.referrals'::regclass) THEN ALTER TABLE public."referrals" ADD CONSTRAINT "referrals_partner_contact_id_contacts_id_fk" FOREIGN KEY ("partner_contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'referrals_client_contact_id_contacts_id_fk' AND conrelid = 'public.referrals'::regclass) THEN ALTER TABLE public."referrals" ADD CONSTRAINT "referrals_client_contact_id_contacts_id_fk" FOREIGN KEY ("client_contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sale_items_workspace_id_workspaces_id_fk' AND conrelid = 'public.sale_items'::regclass) THEN ALTER TABLE public."sale_items" ADD CONSTRAINT "sale_items_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sale_items_sale_id_sales_id_fk' AND conrelid = 'public.sale_items'::regclass) THEN ALTER TABLE public."sale_items" ADD CONSTRAINT "sale_items_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_workspace_id_workspaces_id_fk' AND conrelid = 'public.sales'::regclass) THEN ALTER TABLE public."sales" ADD CONSTRAINT "sales_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sales_contact_id_contacts_id_fk' AND conrelid = 'public.sales'::regclass) THEN ALTER TABLE public."sales" ADD CONSTRAINT "sales_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'scoring_criteria_workspace_id_workspaces_id_fk' AND conrelid = 'public.scoring_criteria'::regclass) THEN ALTER TABLE public."scoring_criteria" ADD CONSTRAINT "scoring_criteria_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'scripts_workspace_id_workspaces_id_fk' AND conrelid = 'public.scripts'::regclass) THEN ALTER TABLE public."scripts" ADD CONSTRAINT "scripts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_workspace_id_workspaces_id_fk' AND conrelid = 'public.tasks'::regclass) THEN ALTER TABLE public."tasks" ADD CONSTRAINT "tasks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workspace_members_workspace_id_workspaces_id_fk' AND conrelid = 'public.workspace_members'::regclass) THEN ALTER TABLE public."workspace_members" ADD CONSTRAINT "workspace_members_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workspace_members_user_id_users_id_fk' AND conrelid = 'public.workspace_members'::regclass) THEN ALTER TABLE public."workspace_members" ADD CONSTRAINT "workspace_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action; END IF; END $migration$;
DO $migration$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workspaces_owner_id_users_id_fk' AND conrelid = 'public.workspaces'::regclass) THEN ALTER TABLE public."workspaces" ADD CONSTRAINT "workspaces_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action; END IF; END $migration$;
CREATE INDEX IF NOT EXISTS "idx_audience_segments_ws" ON public."audience_segments" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_audit_logs_ws" ON public."audit_logs" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_comm_logs_ws" ON public."communication_logs" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_companies_ws" ON public."companies" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_contact_companies_ws" ON public."contact_companies" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_contact_relationships_ws" ON public."contact_relationships" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_contacts_ws" ON public."contacts" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_goals_ws" ON public."goals" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_intel_recs_ws" ON public."intelligence_recommendations" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_lead_score_history_ws" ON public."lead_score_history" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_leads_ws" ON public."leads" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_notifications_ws" ON public."notifications" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_objections_ws" ON public."objections" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_opportunities_ws" ON public."opportunities" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_opp_history_ws" ON public."opportunity_history" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_opp_products_ws" ON public."opportunity_products" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_payments_ws" ON public."payments" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_personas_ws" ON public."personas" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_pipeline_stages_ws" ON public."pipeline_stages" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_pipelines_ws" ON public."pipelines" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_products_ws" ON public."products" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_proposal_items_ws" ON public."proposal_items" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_proposals_ws" ON public."proposals" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_prospecting_ws" ON public."prospecting_campaigns" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_referrals_ws" ON public."referrals" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_sale_items_ws" ON public."sale_items" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_sales_ws" ON public."sales" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_scoring_criteria_ws" ON public."scoring_criteria" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_scripts_ws" ON public."scripts" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_tasks_ws" ON public."tasks" USING btree ("workspace_id");
CREATE INDEX IF NOT EXISTS "idx_workspace_members_ws" ON public."workspace_members" USING btree ("workspace_id");

-- CRM records are served only by the Express API, which validates Supabase Auth
-- and enforces workspace roles in src/lib/rbac.ts. The public Supabase Data API
-- must not read or mutate these tables directly.
DO $$
DECLARE tbl record;
BEGIN
  FOR tbl IN
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      AND table_name = ANY (ARRAY['audience_segments', 'audit_logs', 'communication_logs', 'companies', 'contact_companies', 'contact_relationships', 'contacts', 'goals', 'intelligence_recommendations', 'lead_score_history', 'leads', 'notifications', 'objections', 'opportunities', 'opportunity_history', 'opportunity_products', 'payments', 'personas', 'pipeline_stages', 'pipelines', 'products', 'proposal_items', 'proposals', 'prospecting_campaigns', 'referrals', 'sale_items', 'sales', 'scoring_criteria', 'scripts', 'tasks', 'users', 'workspace_members', 'workspaces']::text[])
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl.table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl.table_name);
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl.table_name
        AND policyname = 'deny_direct_api_access'
    ) THEN
      EXECUTE format('CREATE POLICY deny_direct_api_access ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)', tbl.table_name);
    END IF;
  END LOOP;
END $$;

REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE tbl record;
BEGIN
  FOR tbl IN
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'updated_at'
      AND table_name = ANY (ARRAY['audience_segments', 'audit_logs', 'communication_logs', 'companies', 'contact_companies', 'contact_relationships', 'contacts', 'goals', 'intelligence_recommendations', 'lead_score_history', 'leads', 'notifications', 'objections', 'opportunities', 'opportunity_history', 'opportunity_products', 'payments', 'personas', 'pipeline_stages', 'pipelines', 'products', 'proposal_items', 'proposals', 'prospecting_campaigns', 'referrals', 'sale_items', 'sales', 'scoring_criteria', 'scripts', 'tasks', 'users', 'workspace_members', 'workspaces']::text[])
    GROUP BY table_name
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgrelid = format('public.%I', tbl.table_name)::regclass
        AND tgname = 'set_updated_at' AND NOT tgisinternal
    ) THEN
      EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', tbl.table_name);
    END IF;
  END LOOP;
END $$;


-- Grants necessários ao servidor CRM
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.audience_segments,
  public.audit_logs,
  public.communication_logs,
  public.companies,
  public.contact_companies,
  public.contact_relationships,
  public.contacts,
  public.goals,
  public.intelligence_recommendations,
  public.lead_score_history,
  public.leads,
  public.notifications,
  public.objections,
  public.opportunities,
  public.opportunity_history,
  public.opportunity_products,
  public.payments,
  public.personas,
  public.pipeline_stages,
  public.pipelines,
  public.products,
  public.proposal_items,
  public.proposals,
  public.prospecting_campaigns,
  public.referrals,
  public.sale_items,
  public.sales,
  public.scoring_criteria,
  public.scripts,
  public.tasks,
  public.users,
  public.workspace_members,
  public.workspaces
TO service_role;

-- Campos de jornada dos parceiros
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

-- Storage das fotos de perfil
-- Fotos de perfil públicas (para o avatar) com escrita limitada à pasta do próprio utilizador.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sci-profile-avatars',
  'sci-profile-avatars',
  true,
  1000000,
  array['image/jpeg']::text[]
)
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "SCI profile avatars are publicly readable" on storage.objects;
create policy "SCI profile avatars are publicly readable"
on storage.objects for select
to public
using (bucket_id = 'sci-profile-avatars');

drop policy if exists "SCI users upload their own profile avatar" on storage.objects;
create policy "SCI users upload their own profile avatar"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "SCI users update their own profile avatar" on storage.objects;
create policy "SCI users update their own profile avatar"
on storage.objects for update
to authenticated
using (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "SCI users delete their own profile avatar" on storage.objects;
create policy "SCI users delete their own profile avatar"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'sci-profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Centro de notificações: destinatário individual, preferências, push e fuso horário.
ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Africa/Luanda';

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS recipient_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS dedupe_key text;

DO $$
DECLARE
  old_notification record;
  recipient record;
  assigned_original boolean;
BEGIN
  FOR old_notification IN SELECT * FROM public.notifications WHERE recipient_user_id IS NULL LOOP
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
