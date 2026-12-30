# DOCUMENTO DE PROGRESSO — Restrição do S.C.I. ao "Clube de Parceiros"

> **Este ficheiro é o registo vivo do trabalho.** Atualizar SEMPRE que se concluir uma alteração.
> Se os tokens acabarem, outro agente deve ler este ficheiro primeiro e continuar daqui.
> Data de início: 2026-12-23.

---

## 1. OBJETIVO

Reduzir o projeto `D:\Sistema de Vendas\sci-—-crm-comercial-inteligente`
(React + TypeScript + Express + Drizzle/Postgres) a um programa **apenas para o "Clube de Parceiros"**,
removendo módulos e tabelas, e gerar um **ficheiro SQL** para o utilizador aplicar na base de dados.

### Módulos a REMOVER (pedido do utilizador)
| Módulo (UI) | Chave interna |
|---|---|
| Público-alvo (o utilizador chamou-lhe "seguimento") | `segments` |
| Personas | `personas` |
| Leads | `leads` |
| Empresas | `companies` |
| Prospecção | `prospecting` |
| Funis | `pipelines` |
| Oportunidades | `opportunities` |
| Negociações | (vista filtrada de `OpportunitiesPage`) |
| Propostas | `proposals` |

### Módulos a MANTER e ADAPTAR (não remover) — escolha explícita do utilizador
Dashboard, Centro de Inteligência, Análise de mercado, Comunicação, Contactos, Metas,
Tarefas, Equipe, Relatórios, Parceiros, Vendas, Scripts, Interações, Produtos, Calendário,
Utilizadores, Definições, Presenças, Ajuda.

### Entregável obrigatório ainda NÃO criado
**Ficheiro SQL com `DROP` das tabelas/remoções** — local pretendido: `supabase/migrations/`.

---

## 2. DECISÕES JÁ TOMADAS (não reabrir)

1. "seguimento" na lista do utilizador = módulo **"Público-alvo" (`segments`)** — confirmado.
2. **Negociações removidas** também (era vista filtrada de `OpportunitiesPage`).
3. **Adaptar em vez de remover** nos módulos dependentes — escolha explícita do utilizador.
4. `CommercialDocsPage` fica **só com `modeView="sales"`** (modo `proposals` removido).
5. `IntelligencePages` recebe **só** `modeView="intelligence" | "market_analysis" | "recommendations"`.
6. Responder sempre em **português pt-PT**; manter estilo, indentação e textos UI existentes.
7. `ContactRelationship.companyId` **mantém-se** (é opcional no tipo e é usado no relacionamento).

---

## 3. O QUE JÁ ESTÁ FEITO (concluído e verificado)

### 3.1 Tipos — `src/types/crm.ts`
- [x] Apagados os tipos: `Company, ContactCompanyLink, ScoringCriterion, LeadScoreBreakdownItem,
      Lead, LeadScoreHistoryEntry, AudienceSegment, Persona, ProspectingCampaign,
      PipelineObjective, Pipeline, PipelineStage, Opportunity, OpportunityHistoryEntry,
      ProposalItem, Proposal`.
- [x] `CRMDataset` reduzido para **20 campos**:
      `workspace, currentMember, members, contacts, contactRelationships, recommendations,
      referrals, goals, scripts, objections, communicationLogs, partnerDailyReports,
      attendanceRecords, products, tasks, sales, payments, notifications, auditLogs`.
- [x] `PermissionKey` sem `opportunities.view/manage`, `pipelines.manage`, `proposals.manage`.
- [x] `Script` sem `personaId/segmentId`; `Objection` sem `personaId`.
- [x] `CommunicationLog`/`Task` sem `leadId/opportunityId`.
- [x] `Sale` sem `companyId/opportunityId/proposalId`.
- [x] `Referral` sem `leadId/opportunityId`.
- [x] `IntelligenceRecommendation.contextType` = `'contact' | 'task'` (linha ~163).
- [x] `GoalMetricKey` sem `oportunidades_geradas`.
- [x] `NOTIFICATION_CATEGORIES` sem `'lead'`.
- [x] `APP_MODULE_IDS` = dashboard, contacts, partners, intelligence, market_analysis,
      recommendations, sales, goals, scripts, objections, interactions, tasks, calendar,
      products, reports, users, settings, attendance, team, help.
- [x] `ContactRelationship.companyId?: string | null` mantido (linha 141).

### 3.2 RBAC — `src/lib/rbac.ts`
- [x] 4 permissões removidas de `ALL_PERMISSIONS` e de todos os perfis.

### 3.3 Base de dados — `src/db/schema.ts`
- [x] Removidos 15 exports de tabelas: `audienceSegments, companies, contactCompanies,
      leadScoreHistory, leads, opportunities, opportunityHistory, opportunityProducts,
      personas, pipelineStages, pipelines, proposalItems, proposals, prospectingCampaigns,
      scoringCriteria`.
- [x] Pastas apagadas: `src/modules/{companies,leads,prospecting,pipelines,opportunities}`.

### 3.4 Navegação
- [x] `src/components/navigation/Sidebar.tsx` — itens de menu removidos, ícones não usados
      removidos (`Building2, Briefcase, Compass, FileText, GitBranch, UserCheck, UserCircle2,
      Target` — **verificar**: `Target` voltou a ser usado em `AdminPages.tsx`), resumo de
      "Configurações" atualizado. Os 20 módulos restantes continuam cobertos por `NAV_GROUPS`
      (necessário para `MODULE_META: Record<AppModuleId, ...>` compilar).
- [x] `src/components/navigation/TopBar.tsx` — **CONCLUÍDO**:
      - `CATEGORY_LABELS`: removida a entrada `lead`; `venda` passou para `'Vendas'`.
      - `onQuickAction: (action: 'contact' | 'task') => void`.
      - Item `{ id: 'lead' }` e `{ id: 'opportunity' }` removidos do menu rápido
        (resta só `{ id: 'contact', label: 'Contacto' }`, linha ~275).
      - Pesquisa global: loops sobre `dataset.companies`/`dataset.opportunities` removidos.

### 3.5 Router — `src/App.tsx`
- [x] Imports removidos, `MODULE_PERMISSION` reduzido, `switch` do `ModuleRouter` reduzido,
      quick-actions de lead/oportunidade (estado, modais, handlers) removidos.
- [x] Ficheiro usa **LF** (CRLF=0). Se for fazer splice por PowerShell, juntar com `` `n ``
      e usar `[System.IO.File]::WriteAllText` para não converter para CRLF.

### 3.6 Provider — `src/app/providers/CRMPRovider.tsx`
- [x] **CONCLUÍDO** (compila sem erros). CRUD e arrays de módulos reduzidos.

### 3.7 Backend — `server.ts` (~3215 linhas)
- [x] **CONCLUÍDO** (compila sem erros). Alterações feitas:
  - Rota `POST /api/crm/intelligence/refresh`: removidos `leads/opportunities/pipelines` do
    payload de `generateRecommendations`, removido o bloco `suggestPersonasFromData` +
    `db.insert(personas)`, notificação simplificada (`category: 'inteligencia'`,
    `linkModule: 'recommendations'`), resposta sem `newPersonasCount`/`personas`.
  - `POST /api/crm/sales`: removida a validação/lookup de `opportunityId`
    (`requestedOpportunityId`/`linkedOpportunity`); `resolvedPartnerId` passa a ser
    directamente `requestedPartnerId`. Removidos `companyId`, `opportunityId`, `proposalId`
    do `insert(sales)`.
  - Concretização de venda: removido o ramo `if (created.opportunityId)` que actualizava
    `referrals` por `opportunityId`; fica só o ramo `created.referredByContactId`.
  - `referrals` INSERT: removidos `leadId`/`opportunityId` e os updates a `leads`/`opportunities`.
  - `referrals` PUT: removidos `leadId`/`opportunityId`.
  - `scripts` POST/PUT: removidos `personaId`/`segmentId`.
  - `objections` POST/PUT: removido `personaId`.
  - `communicationLogs` POST: removidos `leadId`/`opportunityId`.
  - `tasks` POST/PUT: removidos `leadId`/`opportunityId`.
  - **Nota:** `contactRelationships` mantém `companyId` (linhas ~535, ~720, ~817).

### 3.8 Motor de inteligência — `src/modules/intelligence/engine.ts`
- [x] **CONCLUÍDO** (compila sem erros). Mantidos `getWorkspacePartnerStatuses`,
      `computePartnerPerformance`, `generateRecommendations`, `analyzeMarketPatterns`,
      `computeLearningMetrics`, `computeScriptEffectiveness`, `DEFAULT_LEAD_STATUSES`,
      `DEFAULT_RELATIONSHIP_TYPES`, `RELATIONSHIP_TARGET_GROUPS`, etc.
      Removidos `suggestPersonasFromData`, `calculateLeadScore`, `DEFAULT_SCORING_CRITERIA`.

### 3.9 Seed de demonstração — `src/services/demo/seedData.ts`
- [x] **CONCLUÍDO** (compila sem erros). Alterações:
  - Imports: removidos `calculateLeadScore` e o bloco `../../modules/pipelines/rules`
    (`ACTIVATION_PIPELINE_STAGES`, `DEFAULT_PIPELINE_STAGES`, `RECRUITMENT_PIPELINE_STAGES`).
  - Apagados os blocos: `companies, contactCompanies, scoringCriteria, rawLeads, leads,
    segments, personas, campaigns, pipelines, pipelineStages, opportunities,
    opportunityHistory, proposals` e as constantes `pipelineId/recruitmentPipelineId/
    activationPipelineId`.
  - Removidas **34 linhas** com `personaId|segmentId|leadId|opportunityId|proposalId`
    (e `companyId` só nas vendas, índice ≥ 700). Mantidos os `companyId` de
    `contactRelationships`.
  - `return { ... }` reduzido para os 20 campos de `CRMDataset`.
  - Recomendações reescritas para o novo domínio:
    - `rec-1` → `recType: 'stagnant_task'`, `contextType: 'task'`, `contextId: 'task-1'`.
    - `rec-2` → mantida (`contact_no_first_touch`, `cont-3`).
    - `rec-3` → `recType: 'contact_priority'`, `contextType: 'contact'`, `contextId: 'cont-1'`.

### 3.10 `src/modules/admin/AdminPages.tsx`
- [x] **CONCLUÍDO nesta sessão** (falta confirmar com `tsc` — ver §6):
  - Removido import `calculateLeadConversionMetrics, calculateOpportunityCloseMetrics`
    de `../dashboard/conversionMetrics` (**o ficheiro `conversionMetrics` já não existe**).
  - Removido `ScoringCriterion` do import de tipos; removido `SlidersHorizontal` dos ícones.
  - `SettingsTabId` sem `'scoring'`; entrada `scoring` removida de `SETTINGS_TABS`.
  - Textos: `estrategia` → label "Estratégia & Público" /
    desc "Áreas de negócio, sectores-alvo, canais e regras do motor.";
    `estados` → desc "Designações de estados, relacionamentos e parceiros."
  - Removido `updateScoringCriteria` do `useCRM()`.
  - Removido o estado `criteriaDraft` e o `const totalMaxPoints`.
  - **Vista `reports` reescrita**:
    - Derivados: `periodContacts`, `periodTasks`, `donePeriodTasks`,
      `taskStatusCounts` (+ `TASK_STATUS_LABELS` com `pendente/em_andamento/atrasada/
      concluida/cancelada`), `recPriorityCounts` (+ `REC_PRIORITY_LABELS`).
    - Novo export `exportContactsExcel` (substitui `exportOpportunitiesExcel`).
    - Botão "Excel Oportunidades" → **"Excel Contactos"**.
    - Subtítulo → "Análise comercial por período, desempenho da equipa, tarefas e recomendações."
    - 5 KPI cards: Facturação, Valor Recebido, **Vendas no Período**, **Contactos no
      Período**, **Tarefas Concluídas** (antes: Conversão de Leads, Taxa de Fecho,
      Negócios Ganhos/Perdidos).
    - Tabela "Desempenho por Colaborador": colunas **Colaborador | Contactos | Tarefas |
      Vendas** (antes: Leads | Oportunidades | Vendas).
    - Secção "Motivos de Perda & Campanhas" → **"Tarefas & Recomendações"** (contagem de
      tarefas por estado + recomendações por prioridade).
  - Bloco `{settingsTab === 'scoring' && (...)}` **apagado** (linhas 1402–1450 removidas).

### 3.11 `src/modules/dashboard/DashboardPage.tsx` (139 erros → 0) — **CONCLUÍDO e verificado com `tsc`**
- **Imports**: removido `./conversionMetrics` (`calculateLeadConversionMetrics`,
  `calculateOpportunityCloseMetrics` — **o ficheiro já não existe**). Ícones passaram a
  `ArrowRight, Banknote, ChevronDown, ClipboardList, Percent, RefreshCw, UserPlus, Users`
  (removidos `Briefcase`, `UserCheck`).
- **Constantes locais**: `LEAD_STATUS_LABELS/BADGES` e `LEAD_GAUGE_GROUPS` substituídas por
  `TASK_STATUS_LABELS`, `TASK_STATUS_BADGES` e `TASK_GAUGE_GROUPS`
  (estados: `pendente, em_andamento, atrasada, concluida, cancelada`).
- **`viewDataset`**: sem `leads`/`opportunities`; filtra `contacts`, `sales`, `tasks`,
  `communicationLogs` (só por `contactId`). O ramo `coordenador_parceiros` usa
  `referralSaleIds` + `referredByContactId`.
- **`metrics`** (novos campos): `totalContacts, prevContacts, referralsCreated,
  prevReferralsCreated, openReferrals, pendingTasks, doneTasks, salesCount, prevSalesCount,
  totalSold, prevSold, activePartners, conversionRate, prevConversionRate, convertedReferrals,
  pendingRecommendations`. Conversão = indicações com `saleId` / indicações do período.
- **`chartsData`**:
  - `opportunityTimeline` agora é **receita realizada vs vendas canceladas** (`timelineLost`
    = soma de vendas `cancelada`).
  - `sparks` = `{ contacts, referrals, tasks, revenue, wins }` (antes tinha `leads,
    qualified, opps`).
  - `funnel` = Contactos → Relacionamentos → Parceiros activos → Indicações → Vendas.
  - `campaigns` → **`taskPriority`** (`[{ nome, total }]`, ordem Urgente/Alta/Média/Baixa).
  - `stageBreakdown` → **volume de vendas por estado de pagamento**
    (Pago/Parcial/Pendente/Cancelada, `value` = soma de `finalAmount`).
  - `leadGauge` → **`taskGauge`**; `recentLeads` → **`recentContacts`**
    (`statusLabel` = `contact.source || 'Contacto'`, sem `score`).
  - Removidos `companyById`, `contactCompanies`, `primaryCompanyFor`, `sale.companyId`.
- **`contextualStats`**: `computeContextualDashboardStats` recebe
  `{ roleView, memberId, members, contacts, sales, tasks, relationships, referrals }`
  (sem `leads/opportunities/pipelines`).
- **`partnerReport`**: `analyzePartnerNetwork` recebe
  `{ contacts, relationships, referrals, sales, logs }`.
- **`activeGoalsProgress`**: `computeGoalProgress` recebe
  `{ members, relationships, referrals, sales }`.
- **`attentionItems`**: `generateRecommendations` sem `leads/opportunities/pipelines`.
- **`navigateFromRec`**: só `contact` → `contacts`, `task` → `tasks`, resto → `intelligence`.
- **`heroKpis` (5)**: Contactos activos · Valor vendido · **Indicações abertas**
  (pillText = parceiros activos) · **Tarefas pendentes** · **Taxa de conversão**
  (indicações → vendas).
- **`stripItems` (5)**: Contactos · Indicações no período · Parceiros activos ·
  Vendas no período · **Recomendações pendentes**.
- **JSX**: cartões renomeados — "Resumo de Oportunidades" → **"Evolução de Receita"**
  (legendas realizado/cancelado); "Leads Recentes" → **"Contactos Recentes"**
  (abre `setSelectedContactId` + `contacts`); "Funil de Conversão" → **"Funil do Clube de
  Parceiros"** (botão → `partners`); "Pipeline por Etapa" → **"Volume por Estado de
  Pagamento"**; "Desempenho das Campanhas" → **"Tarefas por Prioridade"** (BarChart de 1
  série `total`); "Leads por Estado" → **"Tarefas por Estado"** (botão → `tasks`).
- **Painel contextual vendedor**: "Meus contactos" (`seller.activeContacts`),
  "Indicações abertas" (`seller.openReferrals`), "Valor em negociação",
  "Tarefas pendentes", "Vendas fechadas", "Minha conversão de indicações"; botão → `contacts`.
- **Painel admin**: `tm.openOpps` → `tm.openReferrals`.
- **Nota**: `LeadStatusGauge`, `RecentLeadsList`, `StackedBreakdown` mantiveram-se em
  `DashboardCharts.tsx` (componentes genéricos). `StackedBreakdown` ainda tem textos
  hardcoded "Sem oportunidades abertas no pipeline actual." e "opps." nas linhas ~322 e ~345
  de `DashboardCharts.tsx` — **opcional: tornar genéricos**.

### 3.12 `src/modules/contacts/ContactsPage.tsx` (60 erros → 0) — **CONCLUÍDO e verificado com `tsc`**
- **`ContactForm`**: removidos `companyId` e `roleType` dos `setForm(...)` de criação e edição
  (o tipo `ContactForm` nunca os teve).
- **Ficha do contacto**: removidos `linkedCompanyLinks` / `linkedCompanies`
  (usavam `dataset.contactCompanies` e `dataset.companies`, **já não existem**).
- **`computePartnerPerformance`**: chamada sem `opportunities: dataset.opportunities`.
- **`contactLeads` / `contactOpps`**: removidos; `contactRecs` passa a filtrar só
  `r.contextType === 'contact' && r.contextId === selectedContact.id`.
- **Abas**: removida a aba `4. Funis & Processos` (todo o bloco `{activeTab === 'opportunities' …}`
  com `dataset.pipelines`, `dataset.pipelineStages` e `PIPELINE_OBJECTIVE_LABELS`).
  Abas renumeradas: 1 Visão geral & Relacionamentos · 2 Informações profissionais ·
  3 Histórico · 4 Tarefas · 5 Perfil Comercial & Parceiro · 6 Recomendações.
- **Botão "Converter em Lead"** (usava `createLead` + `setActiveModule('leads')`) → **removido**.
- **Aba "Informações profissionais"**: bloco "Empresas Associadas" (lista `linkedCompanies`
  + botão `setLinkCompanyOpen`) substituído por uma grelha de leitura
  (Sector, Origem, Localização, Interesses, Etiquetas) — sem dependências de empresas.
- **Bloco "Qualificação de Cliente & Pontuação de Leads"** (usava `contactLeads`,
  `scoreBreakdown`, `segment`, `scoreBand`) → **removido**.
- **Modal "Associar Empresa"** (`linkCompanyOpen`, `linkForm`, `linkContactCompany`,
  `companies`) → **removido**.
- **Props `companies={companies}`** removidas das 2 chamadas a `<ContactFormModal>`
  (a interface `ContactFormModalProps` não tem essa prop).
- **`computeGoalProgress`** (metas do parceiro): chamada sem `opportunities`.
- **Técnico**: este ficheiro usa **LF**; as remoções por PowerShell foram feitas com
  `ReadAllLines`/`WriteAllText` + `UTF8Encoding($false)` e normalização final para LF.

### 3.13 `src/modules/intelligence/IntelligencePages.tsx` (49 erros → 0) — **CONCLUÍDO e verificado com `tsc`**
- **`modeView`**: tipo reduzido para
  `Extract<AppModuleId, 'intelligence' | 'market_analysis' | 'recommendations'>`.
- **Imports de `./engine`**: removidos `calculateSegmentMatches`, `findSimilarBuyers`,
  `RELATIONSHIP_TARGET_GROUPS` (mantidos `analyzeMarketPatterns`, `analyzePartnerNetwork`,
  `computeLearningMetrics`, `computeScriptEffectiveness`).
- **Imports de tipos**: removidos `AudienceSegment` e `Persona` (mantido
  `IntelligenceRecommendation`).
- **`useCRM()`**: removidos `createSegment`, `updateSegment`, `createPersona`, `updatePersona`.
- **Estado removido**: `segModalOpen`, `editingSeg`, `personaModalOpen`, `editingPersona`,
  `similarPersona`, `segForm`, `personaForm`.
- **Branches apagados por completo**: `if (modeView === 'segments')` (Público-alvo &
  Segmentos, incl. modal de criação/edição) e `if (modeView === 'personas')` (Personas
  Comerciais, incl. modal e "Similares") — o ficheiro passou de 968 para ~460 linhas.
- **`analyzeMarketPatterns`**: recebe `{ contacts, referrals, sales, objections }`
  (sem `companies`, `leads`, `opportunities`, `products`).
- **`analyzePartnerNetwork`**: recebe `{ contacts, relationships, referrals, sales, logs }`
  (sem `opportunities`, `pipelines`, `pipelineStages`).
- **Análise de Mercado (JSX)**:
  - "Amostra Analisada": `sampleSummary.contacts` contactos · `sampleSummary.wonReferrals`
    indicações ganhas · `sampleSummary.sales` vendas.
  - Tabela de sectores: cabeçalho `Leads` → **`Contactos`**, célula `s.totalLeads` →
    `s.totalContacts`.
  - Tabela de origens: cabeçalho `Leads` → **`Contactos`**, `Convertidos` → **`Vendas`**,
    `src.leadsCount` → `src.contactsCount`, `src.wonCount` → `src.salesCount`.
- **Centro de Inteligência (return por omissão)**:
  - Cartão 1: "Pontuação Média dos Leads" → **"Contactos Analisados"**
    (`patterns.sampleSummary.contacts`, sub = vendas · indicações).
  - Cartão 3: "Personas & Segmentos" → **"Scripts & Objectações"**
    (`dataset.scripts.length / dataset.objections.length`).
  - Subtítulo: "…composto por pontuação, análise de padrões, personas, …" →
    "…composto por **análise de padrões, recomendações, scripts e aprendizagem**."

### 3.14 `src/modules/sales/CommercialDocsPage.tsx` (35 erros → 0) — **CONCLUÍDO e verificado com `tsc`**
- **Propriedade**: `modeView: 'proposals' | 'sales'` → **`modeView: 'sales'`** (o `App.tsx`
  já só passa `sales`).
- **Branch inteiro removido**: `if (modeView === 'proposals')` (linhas 149–678 originais —
  lista, modal e "converter proposta em venda"). O ficheiro passou de 1137 para 607 linhas.
- **Imports**: removidos `exportProposalToPDF` e `daysFromNowISO` de `../../lib/formatters`
  (`exportProposalToPDF` **já não existe** nesse módulo) e `Proposal`, `ProposalItem` dos tipos.
- **Constante removida**: `PROPOSAL_STATUS_LABELS`.
- **`useCRM()`**: removidos `createProposal`, `updateProposal`, `updateProposalStatus`.
- **Estado removido**: `proposalModalOpen`, `editingProposal`, `proposalForm`.
- **`saleForm`**: removidos `companyId` e `opportunityId` (também em `openNewSale()` e no
  payload de `createSale`).
- **Derivações removidas**: `companies`, `opportunities`, `proposals`, `filteredProposals`.
- **JSX de vendas**: removido `const company = companies.find(…)` e o sufixo
  `{company ? \` — ${company.tradeName}\` : ''}` no título do cliente; removido o select
  "Empresa" do modal "Registar Nova Venda".
- **Nota**: `can('proposals.manage')` desapareceu com o branch (a permissão já não existe
  em `rbac.ts`); o modo vendas usa `sales.manage`.

### 3.15 `src/modules/intelligence/RecommendationDetailModal.tsx` (23 erros → 0) — **CONCLUÍDO e verificado com `tsc`**
- **`REC_CONTEXT_LABELS`** e **`REC_CONTEXT_MODULES`** reduzidos a `contact` e `task`
  (removidos `lead`→`leads`, `opportunity`→`pipelines`, `campaign`→`prospecting`).
- **`RecommendationContactDetails`**: campo `company` removido (usa
  `CRMDataset['companies']`, que já não existe).
- **`getRecommendationContactDetails`**: só resolve `contact` e `task`
  (`task.contactId`); removidos os ramos `lead`/`opportunity` e os fallbacks
  `task.leadId` / `task.opportunityId` (colunas já não existem em `Task`), além do
  bloco `contactCompanies`/`companies` para empresa.
- **JSX**: `DetailItem label="Empresa"` → **`label="Profissão"`**
  (`contact.profession`) — mantém a grelha de 9 itens.

### 3.16 `src/modules/partners/PartnersPage.tsx` (23 erros → 0) — **CONCLUÍDO e verificado com `tsc`**
- **`useCRM()`**: removido `createOpportunity`.
- **Estado removido**: `convertOppModal` e `convertOppForm` (fluxo "Criar Oportunidade").
- **`computePartnerPerformance`**: chamada sem `opportunities`.
- **`analyzePartnerNetwork`**: chamada sem `opportunities`, `pipelines`, `pipelineStages`.
- **Botão "Abrir Funil de Recrutamento"** (`setActiveModule('pipelines')`, módulo já
  inexistente) → **`setActiveModule('contacts')`** com rótulo **"Ver Contactos"**.
- **Tabela de indicações**: removido o cálculo `opp`/`ref.opportunityId` —
  `value = sale ? sale.finalAmount : 0`.
- **Botão "Criar Oportunidade"** por linha da tabela (`can('opportunities.manage')`) →
  **removido** (mantido o botão de remover indicação, `referrals.manage`).
- **Modal "Converter Indicação em Oportunidade"** inteiro removido (criava oportunidade em
  pipeline/etapa).
- Ficheiro: 1497 → 1361 linhas.

---

### 3.17 ✅ ESTADO FINAL DA COMPILAÇÃO (`tsc` limpo)
- **`npx tsc --noEmit` → 0 erros** · **`npm test` → 18/18** · **`npm run build` → OK**.
- **ENTREGÁVEL SQL criado** (§3.18). **Tarefa concluída.**

### 3.18 ENTREGÁVEL SQL — **CONCLUÍDO**
- Ficheiro: **`supabase/migrations/20261223000000_remover_modulos_clube_parceiros.sql`**
  (UTF-8 sem BOM, 133 linhas, idempotente — todos os DROP com `IF EXISTS`).
- **Conteúdo**:
  1. `DELETE` de dados derivados: `intelligence_recommendations.context_type` nos módulos
     removidos, `notifications.link_module`, `audit_logs.entity_type`.
  2. `ALTER TABLE ... DROP COLUMN IF EXISTS` em **tabelas mantidas**:
     `communication_logs.lead_id/opportunity_id`, `tasks.lead_id/opportunity_id`,
     `referrals.lead_id/opportunity_id`, `sales.company_id/opportunity_id/proposal_id`,
     `scripts.persona_id/segment_id`, `objections.persona_id`.
     (**`contact_relationships.company_id` NÃO é removida** — decisão §2.)
  3. `DROP TABLE IF EXISTS` das **15 tabelas**, por ordem das FKs (filhas primeiro):
     `lead_score_history`, `opportunity_history`, `opportunity_products`,
     `contact_companies`, `proposal_items`, `proposals`, **`opportunities`**,
     **`pipeline_stages`**, **`pipelines`**, `prospecting_campaigns`,
     `audience_segments`, `personas`, `leads`, `companies`, `scoring_criteria`.
  4. Bloco `DO $$` de verificação final (`RAISE NOTICE` se sobrar alguma tabela).
- **Verificações feitas antes de escrever**:
  - Nenhum `FOREIGN KEY` de tabelas mantidas aponta para tabelas removidas (só há FKs
    entre as próprias removidas) → drops seguros sem CASCADE.
  - Nenhum código em `src/` consulta as tabelas removidas (grep limpo).
  - Sem `VIEW`/`FUNCTION` que referenciem as tabelas removidas.
  - Índices e policies removem-se automaticamente com as tabelas.
- **Armadilha documentada (§6)**: não voltar a correr `supabase/setup_complete.sql`
  (`CREATE TABLE IF NOT EXISTS` recriaria as tabelas). Aviso no cabeçalho do SQL.

---

## 4. TRABALHO JÁ DELEGADO A SUBAGENTES (7 falharam por limite de uso)
Foram lançados 7 subagentes que **falharam todos** com "Free usage limit reached".
**Verificação posterior (via `tsc`) mostrou que alguns chegaram a alterar ficheiros antes
de falhar** — por isso é OBRIGATÓRIO correr `tsc` antes de assumir que um ficheiro está por fazer.

---

## 5. O QUE FALTA FAZER (ordem de dependência)

> **Estado obtido por `npx tsc --noEmit` (última execução completa): 0 erros — compilação TypeScript limpa.**
> Ficheiros já limpos: `CRMProvider`, `server.ts`, `crmRepository.ts`, `datasetAccess.ts`,
> `reminderWorker.ts`, `engine.ts`, `engine.test.ts`, `seedData.ts`,
> `admin/AdminPages.tsx`, `DashboardPage`?,
> `conversionMetrics`?, `TeamPage`, `GoalsPage`, `CommunicationPage`, `OperationsPage`,
> `partners-base` — **confirmar sempre com `tsc`**.

### Ficheiros com erros — **TODOS CONCLUÍDOS (última medição: 0 erros de `tsc`)**
| Ficheiro | Erros | Estado |
|---|---|---|
| `src/modules/dashboard/DashboardPage.tsx` | 139 | **CONCLUÍDO — `tsc` limpo (verificado)** |
| `src/modules/contacts/ContactsPage.tsx` | 60 | **CONCLUÍDO — `tsc` limpo (verificado)** |
| `src/modules/intelligence/IntelligencePages.tsx` | 49 | **CONCLUÍDO — `tsc` limpo (verificado)** |
| `src/modules/sales/CommercialDocsPage.tsx` | 35 | **CONCLUÍDO — `tsc` limpo (verificado)** |
| `src/modules/intelligence/RecommendationDetailModal.tsx` | 23 | **CONCLUÍDO — `tsc` limpo (verificado)** |
| `src/modules/partners/PartnersPage.tsx` | 23 | **CONCLUÍDO — `tsc` limpo (verificado)** |
| `src/modules/admin/AdminPages.tsx` | 21 | **CONCLUÍDO — `tsc` limpo (verificado)** |

> ✅ **`npx tsc --noEmit` devolveu 0 linhas de erro** (verificado após PartnersPage).

### 5.2 `src/modules/dashboard/DashboardPage.tsx` — **FEITO (ver §3.11)**

### 5.3 `src/modules/contacts/ContactsPage.tsx` — **FEITO (ver §3.12)**

### 5.4 `src/modules/intelligence/IntelligencePages.tsx` — **FEITO (ver §3.13)**

### 5.5 `src/modules/intelligence/RecommendationDetailModal.tsx` — **FEITO (ver §3.15)**

### 5.6 `src/modules/sales/CommercialDocsPage.tsx` — **FEITO (ver §3.14)**

### 5.7 `src/modules/partners/PartnersPage.tsx` — **FEITO (ver §3.16)**

### 5.8 Corrigir imports partidos em qualquer sítio
- `DEFAULT_PIPELINE_STAGES` / `validateStageTransition` de `modules/pipelines/rules` (**apagado**).
- `DEFAULT_SCORING_CRITERIA` de `modules/intelligence/engine` (**removido**).
- `PIPELINE_OBJECTIVE_LABELS` em `ContactsPage`.
- `calculateLeadConversionMetrics` / `calculateOpportunityCloseMetrics` de
  `modules/dashboard/conversionMetrics` (**apagado**).
- `suggestPersonasFromData`, `calculateLeadScore`.

### 5.9 ENTREGÁVEL: ficheiro SQL de DROP — **FEITO (ver §3.18)**
- [x] Criado em `supabase/migrations/20261223000000_remover_modulos_clube_parceiros.sql`.
- [x] `DROP TABLE IF EXISTS` para as 15 tabelas removidas + `IF EXISTS` de colunas removidas
      (`tasks.lead_id/opportunity_id`, `communication_logs.lead_id/opportunity_id`,
      `sales.company_id/opportunity_id/proposal_id`, `referrals.lead_id/opportunity_id`,
      `scripts.persona_id/segment_id`, `objections.persona_id`,
      `contact_relationships.company_id` **→ NÃO removida** — mantida como opcional).
- [x] Nomes reais das colunas verificados em `src/db/schema.ts` e nas migrations.

### 5.10 Verificação final — **FEITO**
```powershell
npx tsc --noEmit      # ✅ 0 erros
npm test              # ✅ 18/18 testes (tsx --test)
npm run build         # ✅ vite build OK (aviso de chunk >500 kB, pré-existente)
```

---

## 6. CONTEXTO TÉCNICO / ARMADILHAS

- **PowerShell + caracteres especiais**: o nome da pasta contém `—` (em dash). Scripts `.ps1`
  gravados em UTF-8 sem BOM corrompem o caminho. **Solução usada**: descobrir a raiz com
  `Get-ChildItem -Path "D:\Sistema de Vendas" -Directory | Where-Object { $_.Name -like "sci-*" }`
  e construir o caminho com `Join-Path`. Replicar este padrão em qualquer script.
- Scripts auxiliares criados em `C:\Users\DAG Lda\AppData\Local\Temp\opencode\`:
  `clean-seed.ps1`, `clean-seed2.ps1`, `rm-scoring.ps1`, `rm-scoring2.ps1`.
- **Não há git** neste projeto (`git status` falha) → não há como reverter; ter cuidado.
- `App.tsx` usa **LF**; os restantes ficheiros podem usar CRLF — respeitar o existente.
- Preferir `edit` (substituição exacta) sobre scripts de splice sempre que possível.
- **Nunca reescrever ficheiros inteiros com `write`** se o ficheiro já tem alterações do
  utilizador — usar `edit`.
- **Ordem dos DROPs em SQL**: `opportunities` tem FK para `pipelines`/`pipeline_stages` e
  `leads`/`contact_companies` para `companies` — as tabelas filhas têm de cair **antes**
  das pais, senão o Postgres devolve `2BP01: cannot drop table ... because other objects
  depend on it`. A migration `20261223000000_remover_modulos_clube_parceiros.sql` já está
  ordenada corretamente (e é idempotente — pode ser reexecutada após uma falha parcial).
- **`supabase/setup_complete.sql` usa `CREATE TABLE IF NOT EXISTS`** → se for corrido DEPOIS da
  migração `20261223000000_remover_modulos_clube_parceiros.sql`, **recria as 15 tabelas
  removidas**. Não voltar a correr esse script (aviso incluído no cabeçalho do SQL).
- Ordem de diagnóstico sempre igual:
  ```powershell
  npx tsc --noEmit 2>&1 | ForEach-Object { if ($_ -match '^(.*?)\(\d+,\d+\)') { $matches[1] } } |
    Group-Object | Sort-Object Count -Descending | Format-Table Count, Name -AutoSize
  ```

---

## 7. HISTÓRICO DE ALTERAÇÕES (append-only)

| # | Data | Ficheiro | O que foi feito |
|---|---|---|---|
| 1 | 2026-12-23 | `src/types/crm.ts` | Tipos e `CRMDataset` reduzidos (ver §3.1) |
| 2 | 2026-12-23 | `src/lib/rbac.ts` | 4 permissões removidas |
| 3 | 2026-12-23 | `src/db/schema.ts` | 15 tabelas removidas |
| 4 | 2026-12-23 | `src/modules/{companies,leads,prospecting,pipelines,opportunities}` | Pastas apagadas |
| 5 | 2026-12-23 | `Sidebar.tsx` | Menus e ícones removidos |
| 6 | 2026-12-23 | `App.tsx` | Router/quick-actions reduzidos |
| 7 | 2026-12-23 | `TopBar.tsx` | Categoria `lead`, acções rápidas e pesquisa reduzidas |
| 8 | 2026-12-23 | `CRMProvider.tsx` | Reduzido (compila) |
| 9 | 2026-12-23 | `server.ts` | Rotas/inserts reduzidos (compila) |
| 10 | 2026-12-23 | `intelligence/engine.ts` | Scoring/personas removidos (compila) |
| 11 | 2026-12-23 | `services/demo/seedData.ts` | Seed reduzido a 20 campos (compila) |
| 12 | 2026-12-23 | `modules/admin/AdminPages.tsx` | Vista relatórios + tab scoring reescritos (**confirmar tsc**) |
| 13 | 2026-12-23 | `modules/dashboard/DashboardPage.tsx` | 139 → 0 erros (ver §3.11) |
| 14 | 2026-12-23 | `modules/contacts/ContactsPage.tsx` | 60 → 0 erros (ver §3.12) |
| 15 | 2026-12-23 | `modules/intelligence/IntelligencePages.tsx` | 49 → 0 erros (ver §3.13) |
| 16 | 2026-12-23 | `modules/sales/CommercialDocsPage.tsx` | 35 → 0 erros, modo `proposals` removido (ver §3.14) |
| 17 | 2026-12-23 | `modules/intelligence/RecommendationDetailModal.tsx` | 23 → 0 erros (ver §3.15) |
| 18 | 2026-12-23 | `modules/partners/PartnersPage.tsx` | 23 → 0 erros, fluxo oportunidade removido (ver §3.16) |
| 19 | 2026-12-23 | `supabase/migrations/20261223000000_remover_modulos_clube_parceiros.sql` | **ENTREGÁVEL SQL** criado (ver §3.18) |
| 20 | 2026-12-23 | verificação final | `tsc` 0 erros · `npm test` 18/18 · `npm run build` OK |
| 21 | 2026-12-23 | SQL migration (correção) | Ordem dos DROPs corrigida — `opportunities` cai antes de `pipeline_stages`/`pipelines` (erro 2BP01 na 1.ª execução; ficheiro idempotente, reexecutar) |

---

## 8. COMANDO DE DIAGNÓSTICO RÁPIDO (para o próximo agente)

```powershell
cd "D:\Sistema de Vendas\sci-—-crm-comercial-inteligente"
npx tsc --noEmit 2>&1 | Select-Object -First 60
```
