CREATE TABLE "audience_segments" (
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
--> statement-breakpoint
CREATE TABLE "audit_logs" (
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
--> statement-breakpoint
CREATE TABLE "communication_logs" (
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
--> statement-breakpoint
CREATE TABLE "companies" (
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
--> statement-breakpoint
CREATE TABLE "contact_companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"role_type" text DEFAULT 'decisor' NOT NULL,
	"job_title" text DEFAULT '',
	"is_primary" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_relationships" (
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
--> statement-breakpoint
CREATE TABLE "contacts" (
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
--> statement-breakpoint
CREATE TABLE "goals" (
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
--> statement-breakpoint
CREATE TABLE "intelligence_recommendations" (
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
--> statement-breakpoint
CREATE TABLE "lead_score_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"lead_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"score_band" text NOT NULL,
	"breakdown" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reason" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leads" (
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
--> statement-breakpoint
CREATE TABLE "notifications" (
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
--> statement-breakpoint
CREATE TABLE "objections" (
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
--> statement-breakpoint
CREATE TABLE "opportunities" (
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
--> statement-breakpoint
CREATE TABLE "opportunity_history" (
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
--> statement-breakpoint
CREATE TABLE "opportunity_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"opportunity_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price" numeric(14, 2) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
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
--> statement-breakpoint
CREATE TABLE "personas" (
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
--> statement-breakpoint
CREATE TABLE "pipeline_stages" (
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
--> statement-breakpoint
CREATE TABLE "pipelines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"objective" text DEFAULT 'vendas' NOT NULL,
	"description" text DEFAULT '',
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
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
--> statement-breakpoint
CREATE TABLE "proposal_items" (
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
--> statement-breakpoint
CREATE TABLE "proposals" (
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
--> statement-breakpoint
CREATE TABLE "prospecting_campaigns" (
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
--> statement-breakpoint
CREATE TABLE "referrals" (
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
--> statement-breakpoint
CREATE TABLE "sale_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"product_id" uuid,
	"description" text NOT NULL,
	"quantity" numeric(10, 2) DEFAULT '1' NOT NULL,
	"unit_price" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_price" numeric(14, 2) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales" (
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
--> statement-breakpoint
CREATE TABLE "scoring_criteria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '',
	"max_points" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scripts" (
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
--> statement-breakpoint
CREATE TABLE "tasks" (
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
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uid" text NOT NULL,
	"email" text NOT NULL,
	"full_name" text DEFAULT 'Utilizador' NOT NULL,
	"avatar_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
CREATE TABLE "workspace_members" (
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
--> statement-breakpoint
CREATE TABLE "workspaces" (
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
--> statement-breakpoint
ALTER TABLE "audience_segments" ADD CONSTRAINT "audience_segments_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communication_logs" ADD CONSTRAINT "communication_logs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companies" ADD CONSTRAINT "companies_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_companies" ADD CONSTRAINT "contact_companies_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_companies" ADD CONSTRAINT "contact_companies_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_companies" ADD CONSTRAINT "contact_companies_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_relationships" ADD CONSTRAINT "contact_relationships_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_relationships" ADD CONSTRAINT "contact_relationships_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intelligence_recommendations" ADD CONSTRAINT "intelligence_recommendations_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_score_history" ADD CONSTRAINT "lead_score_history_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_score_history" ADD CONSTRAINT "lead_score_history_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "objections" ADD CONSTRAINT "objections_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_pipeline_id_pipelines_id_fk" FOREIGN KEY ("pipeline_id") REFERENCES "public"."pipelines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_stage_id_pipeline_stages_id_fk" FOREIGN KEY ("stage_id") REFERENCES "public"."pipeline_stages"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_history" ADD CONSTRAINT "opportunity_history_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_history" ADD CONSTRAINT "opportunity_history_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_products" ADD CONSTRAINT "opportunity_products_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_products" ADD CONSTRAINT "opportunity_products_opportunity_id_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personas" ADD CONSTRAINT "personas_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline_stages" ADD CONSTRAINT "pipeline_stages_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipeline_stages" ADD CONSTRAINT "pipeline_stages_pipeline_id_pipelines_id_fk" FOREIGN KEY ("pipeline_id") REFERENCES "public"."pipelines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pipelines" ADD CONSTRAINT "pipelines_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal_items" ADD CONSTRAINT "proposal_items_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal_items" ADD CONSTRAINT "proposal_items_proposal_id_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prospecting_campaigns" ADD CONSTRAINT "prospecting_campaigns_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_partner_contact_id_contacts_id_fk" FOREIGN KEY ("partner_contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_client_contact_id_contacts_id_fk" FOREIGN KEY ("client_contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scoring_criteria" ADD CONSTRAINT "scoring_criteria_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scripts" ADD CONSTRAINT "scripts_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_audience_segments_ws" ON "audience_segments" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_audit_logs_ws" ON "audit_logs" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_comm_logs_ws" ON "communication_logs" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_companies_ws" ON "companies" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_contact_companies_ws" ON "contact_companies" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_contact_relationships_ws" ON "contact_relationships" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_contacts_ws" ON "contacts" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_goals_ws" ON "goals" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_intel_recs_ws" ON "intelligence_recommendations" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_lead_score_history_ws" ON "lead_score_history" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_leads_ws" ON "leads" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_notifications_ws" ON "notifications" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_objections_ws" ON "objections" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_opportunities_ws" ON "opportunities" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_opp_history_ws" ON "opportunity_history" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_opp_products_ws" ON "opportunity_products" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_payments_ws" ON "payments" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_personas_ws" ON "personas" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_pipeline_stages_ws" ON "pipeline_stages" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_pipelines_ws" ON "pipelines" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_products_ws" ON "products" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_proposal_items_ws" ON "proposal_items" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_proposals_ws" ON "proposals" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_prospecting_ws" ON "prospecting_campaigns" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_referrals_ws" ON "referrals" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_sale_items_ws" ON "sale_items" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_sales_ws" ON "sales" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_scoring_criteria_ws" ON "scoring_criteria" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_scripts_ws" ON "scripts" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_tasks_ws" ON "tasks" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "idx_workspace_members_ws" ON "workspace_members" USING btree ("workspace_id");
--> statement-breakpoint
-- CRM records are served only by the Express API, which validates Supabase Auth
-- and enforces workspace roles in src/lib/rbac.ts. The public Supabase Data API
-- must not read or mutate these tables directly.
DO $$
DECLARE tbl record;
BEGIN
  FOR tbl IN
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl.table_name);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl.table_name);
    EXECUTE format(
      'CREATE POLICY deny_direct_api_access ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
      tbl.table_name
    );
  END LOOP;
END $$;
--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
--> statement-breakpoint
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
--> statement-breakpoint
DO $$
DECLARE tbl record;
BEGIN
  FOR tbl IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'updated_at'
    GROUP BY table_name
  LOOP
    EXECUTE format(
      'CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      tbl.table_name
    );
  END LOOP;
END $$;
