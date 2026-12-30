-- ============================================================================
-- Clube de Parceiros — remoção dos módulos de vendas clássicos
--
-- REMOVE: Público-alvo (segmentos), Personas, Leads, Empresas, Prospecção,
--         Funis (pipelines/etapas), Oportunidades, Negociações e Propostas.
--
-- MANTÉM: Contactos, Relacionamentos, Indicações, Vendas & Pagamentos,
--         Metas, Tarefas, Recomendações, Scripts, Objectações, Comunicação,
--         Parceiros, Equipa, Relatórios e Centro de Inteligência.
--
-- Este ficheiro é IDEMPOTENTE: pode ser executado mais do que uma vez
-- (todos os DROP usam IF EXISTS / IF EXISTS de coluna).
-- Executar no Supabase SQL Editor ou via `supabase db push`.
--
-- ⚠ ATENÇÃO: NÃO voltar a correr `supabase/setup_complete.sql` depois desta
--   migração — esse script usa `CREATE TABLE IF NOT EXISTS` e voltaria a
--   criar as tabelas removidas.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Dados derivados que deixam de ter significado
-- ----------------------------------------------------------------------------
-- Recomendações cujo contexto já não existe no produto (só restam 'contact' e 'task')
DELETE FROM public.intelligence_recommendations
 WHERE context_type IN (
       'lead', 'leads', 'opportunity', 'opportunities', 'campaign',
       'segment', 'audience_segment', 'persona', 'proposal', 'negotiation'
 );

-- Notificações apontando para módulos removidos
DELETE FROM public.notifications
 WHERE link_module IN (
       'leads', 'opportunities', 'pipelines', 'proposals',
       'prospecting', 'segments', 'personas', 'negotiations', 'companies'
 );

-- Registo de auditoria das entidades removidas
DELETE FROM public.audit_logs
 WHERE entity_type IN (
       'lead', 'leads', 'opportunity', 'opportunities', 'proposal', 'proposals',
       'segment', 'audience_segments', 'persona', 'personas', 'company', 'companies',
       'pipeline', 'pipelines', 'pipeline_stage', 'pipeline_stages',
       'prospecting_campaign', 'prospecting_campaigns', 'scoring_criteria', 'negotiation'
 );

-- ----------------------------------------------------------------------------
-- 2. Colunas removidas das tabelas que SÃO MANTIDAS
--    (sem FKs definidas nestas colunas — ver migration inicial)
-- ----------------------------------------------------------------------------
ALTER TABLE public.communication_logs DROP COLUMN IF EXISTS lead_id;
ALTER TABLE public.communication_logs DROP COLUMN IF EXISTS opportunity_id;

ALTER TABLE public.tasks DROP COLUMN IF EXISTS lead_id;
ALTER TABLE public.tasks DROP COLUMN IF EXISTS opportunity_id;

ALTER TABLE public.referrals DROP COLUMN IF EXISTS lead_id;
ALTER TABLE public.referrals DROP COLUMN IF EXISTS opportunity_id;

ALTER TABLE public.sales DROP COLUMN IF EXISTS company_id;
ALTER TABLE public.sales DROP COLUMN IF EXISTS opportunity_id;
ALTER TABLE public.sales DROP COLUMN IF EXISTS proposal_id;

ALTER TABLE public.scripts DROP COLUMN IF EXISTS persona_id;
ALTER TABLE public.scripts DROP COLUMN IF EXISTS segment_id;

ALTER TABLE public.objections DROP COLUMN IF EXISTS persona_id;

-- ----------------------------------------------------------------------------
-- 3. Tabelas removidas (filhas primeiro — ordem das FKs, sem CASCADE)
--    lead_score_history→leads · opportunity_*→opportunities ·
--    proposal_items→proposals · opportunities→pipelines/pipeline_stages ·
--    pipeline_stages→pipelines · leads/contact_companies→companies
-- ----------------------------------------------------------------------------
-- Histórico / ligação a leads, oportunidades e propostas
DROP TABLE IF EXISTS public.lead_score_history;
DROP TABLE IF EXISTS public.opportunity_history;
DROP TABLE IF EXISTS public.opportunity_products;
DROP TABLE IF EXISTS public.contact_companies;
DROP TABLE IF EXISTS public.proposal_items;

-- Propostas
DROP TABLE IF EXISTS public.proposals;

-- Oportunidades (depende de pipelines/pipeline_stages — tem de sair antes)
DROP TABLE IF EXISTS public.opportunities;

-- Funis e etapas (etapas antes de funis)
DROP TABLE IF EXISTS public.pipeline_stages;
DROP TABLE IF EXISTS public.pipelines;

-- Prospecção / campanhas
DROP TABLE IF EXISTS public.prospecting_campaigns;

-- Público-alvo e personas
DROP TABLE IF EXISTS public.audience_segments;
DROP TABLE IF EXISTS public.personas;

-- Leads (depende de companies — tem de sair antes)
DROP TABLE IF EXISTS public.leads;

-- Empresas
DROP TABLE IF EXISTS public.companies;

-- Critérios de pontuação de leads
DROP TABLE IF EXISTS public.scoring_criteria;

-- ----------------------------------------------------------------------------
-- 4. Verificação final (opcional — falha se algo inesperado sobrar)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  leftover text;
BEGIN
  SELECT string_agg(tab, ', ' ORDER BY tab)
    INTO leftover
    FROM (
      SELECT 'public.' || table_name AS tab
        FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_type = 'BASE TABLE'
         AND table_name IN (
               'audience_segments', 'personas', 'leads', 'lead_score_history',
               'companies', 'contact_companies', 'prospecting_campaigns',
               'pipelines', 'pipeline_stages', 'opportunities',
               'opportunity_history', 'opportunity_products',
               'proposals', 'proposal_items', 'scoring_criteria'
             )
    ) t;

  IF leftover IS NOT NULL THEN
    RAISE NOTICE 'ATENÇÃO: tabelas ainda presentes após a migração: %', leftover;
  ELSE
    RAISE NOTICE 'OK: 15 tabelas dos módulos removidos já não existem.';
  END IF;
END $$;
