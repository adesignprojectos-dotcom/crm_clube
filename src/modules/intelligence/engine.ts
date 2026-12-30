import type {
  CommunicationLog,
  Contact,
  ContactRelationship,
  Goal,
  IntelligenceRecommendation,
  Objection,
  Referral,
  Sale,
  Script,
  Task,
  Workspace,
  WorkspaceMember,
} from '../../types/crm';

export interface MarketPatternReport {
  hasSufficientData: boolean;
  sampleSummary: {
    contacts: number;
    referrals: number;
    wonReferrals: number;
    sales: number;
  };
  insufficiencyReason: string | null;
  topSectors: Array<{ sector: string; totalContacts: number; salesCount: number; conversionRate: number; revenue: number }>;
  topSources: Array<{ source: string; contactsCount: number; salesCount: number; conversionRate: number }>;
  topBuyerRoles: Array<{ role: string; count: number; wonCount: number }>;
  topProducts: Array<{ name: string; unitsSold: number; revenue: number }>;
  topObjections: Array<{ category: string; description: string; usageCount: number; successRate: number }>;
  lossReasons: Array<{ reason: string; count: number }>;
  averageSaleValue: number;
  overallConversionRate: number;
  wonProfileSummary: string[];
}

// Componente 2: Motor de Análise de Padrões (sem conclusões sem dados suficientes)
export function analyzeMarketPatterns(data: {
  contacts: Contact[];
  referrals: Referral[];
  sales: Sale[];
  objections: Objection[];
}): MarketPatternReport {
  const contactById = new Map(data.contacts.map((c) => [c.id, c]));
  const validSales = data.sales.filter((s) => s.status !== 'cancelada');
  const wonRefs = data.referrals.filter((r) => r.stageStatus === 'concretizada');
  const lostRefs = data.referrals.filter((r) => r.stageStatus === 'perdida');

  const hasSufficientData = data.contacts.length >= 3 && validSales.length >= 3;
  const insufficiencyReason = hasSufficientData
    ? null
    : 'Dados insuficientes para conclusões estatísticas robustas. São necessários pelo menos 3 contactos e 3 vendas registadas.';

  // Sectores: contactos activos e receita gerada por sector
  const sectorMap = new Map<string, { totalContacts: number; salesCount: number; revenue: number }>();
  for (const contact of data.contacts) {
    if (contact.archived) continue;
    const sector = (contact.sector || 'Não especificado').trim();
    const cur = sectorMap.get(sector) ?? { totalContacts: 0, salesCount: 0, revenue: 0 };
    cur.totalContacts += 1;
    sectorMap.set(sector, cur);
  }
  for (const sale of validSales) {
    const contact = contactById.get(sale.contactId);
    const sector = (contact?.sector || 'Não especificado').trim();
    const cur = sectorMap.get(sector) ?? { totalContacts: 0, salesCount: 0, revenue: 0 };
    cur.salesCount += 1;
    cur.revenue += Number(sale.finalAmount) || 0;
    sectorMap.set(sector, cur);
  }

  const topSectors = Array.from(sectorMap.entries())
    .map(([sector, s]) => ({
      sector,
      totalContacts: s.totalContacts,
      salesCount: s.salesCount,
      conversionRate: s.totalContacts > 0 ? Math.round((s.salesCount / s.totalContacts) * 100) : 0,
      revenue: s.revenue,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.conversionRate - a.conversionRate)
    .slice(0, 6);

  // Origens de aquisição dos contactos
  const sourceMap = new Map<string, { contactsCount: number; salesCount: number }>();
  for (const contact of data.contacts) {
    if (contact.archived) continue;
    const src = (contact.source || 'Directo').trim();
    const cur = sourceMap.get(src) ?? { contactsCount: 0, salesCount: 0 };
    cur.contactsCount += 1;
    sourceMap.set(src, cur);
  }
  for (const sale of validSales) {
    const contact = contactById.get(sale.contactId);
    if (!contact) continue;
    const src = (contact.source || 'Directo').trim();
    const cur = sourceMap.get(src) ?? { contactsCount: 0, salesCount: 0 };
    cur.salesCount += 1;
    sourceMap.set(src, cur);
  }
  const topSources = Array.from(sourceMap.entries())
    .map(([source, v]) => ({
      source,
      contactsCount: v.contactsCount,
      salesCount: v.salesCount,
      conversionRate: v.contactsCount > 0 ? Math.round((v.salesCount / v.contactsCount) * 100) : 0,
    }))
    .sort((a, b) => b.salesCount - a.salesCount || b.contactsCount - a.contactsCount)
    .slice(0, 5);

  // Cargos / Tipos de Comprador (contactos com vendas associadas)
  const roleMap = new Map<string, { count: number; wonCount: number }>();
  for (const sale of validSales) {
    const contact = contactById.get(sale.contactId);
    const role = (contact?.jobTitle || 'Cargo não indicado').trim();
    const cur = roleMap.get(role) ?? { count: 0, wonCount: 0 };
    cur.count += 1;
    if (sale.status === 'pago') cur.wonCount += 1;
    roleMap.set(role, cur);
  }
  const topBuyerRoles = Array.from(roleMap.entries())
    .map(([role, v]) => ({ role, ...v }))
    .sort((a, b) => b.wonCount - a.wonCount || b.count - a.count)
    .slice(0, 5);

  // Produtos mais vendidos
  const prodMap = new Map<string, { name: string; unitsSold: number; revenue: number }>();
  for (const sale of validSales) {
    for (const item of sale.items ?? []) {
      const key = item.description;
      const cur = prodMap.get(key) ?? { name: key, unitsSold: 0, revenue: 0 };
      cur.unitsSold += Number(item.quantity) || 0;
      cur.revenue += Number(item.totalPrice) || 0;
      prodMap.set(key, cur);
    }
  }
  const topProducts = Array.from(prodMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Objecções mais frequentes
  const topObjections = [...data.objections]
    .sort((a, b) => b.usageCount - a.usageCount)
    .slice(0, 5)
    .map((o) => ({
      category: o.category,
      description: o.description,
      usageCount: o.usageCount,
      successRate: o.usageCount > 0 ? Math.round((o.successCount / o.usageCount) * 100) : 0,
    }));

  // Motivos de perda (indicações perdidas)
  const lossMap = new Map<string, number>();
  for (const ref of lostRefs) {
    const reason = (ref.notes || '').trim() || 'Motivo não registado';
    lossMap.set(reason, (lossMap.get(reason) ?? 0) + 1);
  }
  const lossReasons = Array.from(lossMap.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const totalRevenue = validSales.reduce((acc, s) => acc + (Number(s.finalAmount) || 0), 0);
  const averageSaleValue = validSales.length > 0 ? Math.round(totalRevenue / validSales.length) : 0;
  const overallConversionRate =
    data.referrals.length > 0
      ? Math.round((wonRefs.length / data.referrals.length) * 100)
      : data.contacts.length > 0
        ? Math.round((validSales.length / data.contacts.length) * 100)
        : 0;

  const wonProfileSummary: string[] = [];
  if (hasSufficientData) {
    if (topSectors[0]) {
      wonProfileSummary.push(
        `Sector líder: ${topSectors[0].sector} (${topSectors[0].conversionRate}% conversão).`
      );
    }
    if (topBuyerRoles[0]) {
      wonProfileSummary.push(`Decisor recorrente: ${topBuyerRoles[0].role}.`);
    }
    if (topSources[0]) {
      wonProfileSummary.push(`Origem mais eficaz: ${topSources[0].source}.`);
    }
  }

  return {
    hasSufficientData,
    sampleSummary: {
      contacts: data.contacts.length,
      referrals: data.referrals.length,
      wonReferrals: wonRefs.length,
      sales: validSales.length,
    },
    insufficiencyReason,
    topSectors,
    topSources,
    topBuyerRoles,
    topProducts,
    topObjections,
    lossReasons,
    averageSaleValue,
    overallConversionRate,
    wonProfileSummary,
  };
}

// Componente 4: Motor de Recomendações ("O QUE MERECE A TUA ATENÇÃO?")
export function generateRecommendations(params: {
  nowIso?: string;
  stagnationDays: number;
  contacts: Contact[];
  tasks: Task[];
  logs: CommunicationLog[];
  relationships?: ContactRelationship[];
  referrals?: Referral[];
  existingRecommendations?: IntelligenceRecommendation[];
}): Array<Omit<IntelligenceRecommendation, 'id' | 'workspaceId' | 'createdAt'>> {
  const now = params.nowIso ? new Date(params.nowIso) : new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const existingKeys = new Set(
    (params.existingRecommendations ?? [])
      .map((r) => `${r.recType}:${r.contextId}`)
  );

  // Componente 5: Ajustar prioridades com base em aprendizagem histórica registada
  const outcomeBoostByType = computeLearningMetrics(params.existingRecommendations ?? []).boostByType;

  const recs: Array<Omit<IntelligenceRecommendation, 'id' | 'workspaceId' | 'createdAt'>> = [];

  const pushIfNew = (item: Omit<IntelligenceRecommendation, 'id' | 'workspaceId' | 'createdAt'>) => {
    const key = `${item.recType}:${item.contextId}`;
    if (existingKeys.has(key)) return;
    const learnedBoost = outcomeBoostByType[item.recType] ?? 0;
    const adjustedPriority =
      learnedBoost > 0.25 && item.priority === 'media'
        ? 'alta'
        : learnedBoost < -0.25 && item.priority === 'alta'
          ? 'media'
          : item.priority;

    recs.push({ ...item, priority: adjustedPriority });
  };

  // 1. Contactos sem primeira abordagem (> 2 dias sem interacções)
  for (const contact of params.contacts) {
    if (contact.archived) continue;
    const hasLog = params.logs.some((l) => l.contactId === contact.id);
    if (!hasLog) {
      const ageDays = Math.floor((now.getTime() - new Date(contact.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      if (ageDays >= 2) {
        pushIfNew({
          recType: 'contact_no_first_touch',
          contextType: 'contact',
          contextId: contact.id,
          title: `Primeira abordagem pendente: ${contact.fullName}`,
          reason: `Contacto registado há ${ageDays} dias sem qualquer interacção comercial registada.`,
          supportingData: { daysSinceCreated: ageDays, sector: contact.sector },
          suggestedAction: 'Enviar mensagem de primeiro contacto via WhatsApp ou Email utilizando um script de abertura.',
          priority: ageDays >= 5 ? 'alta' : 'media',
          status: 'pendente',
          outcome: null,
          outcomeNotes: '',
        });
      }
    }
  }

  // 2. Tarefas atrasadas
  for (const task of params.tasks) {
    if ((task.status === 'pendente' || task.status === 'em_andamento' || task.status === 'atrasada') && task.dueDate < todayStr) {
      pushIfNew({
        recType: 'overdue_task',
        contextType: 'task',
        contextId: task.id,
        title: `Tarefa atrasada: ${task.title}`,
        reason: `Agendada para ${task.dueDate} (${task.dueTime}) e ainda não concluída.`,
        supportingData: { dueDate: task.dueDate, taskType: task.taskType },
        suggestedAction: 'Concluir tarefa hoje ou reagendar com nova data realista.',
        priority: task.priority === 'urgente' || task.priority === 'alta' ? 'alta' : 'media',
        status: 'pendente',
        outcome: null,
        outcomeNotes: '',
      });
    }
  }

  // 3. Parceiros registados sem activação, parceiros inactivos e indicações pendentes
  for (const rel of params.relationships ?? []) {
    if (rel.relationshipType !== 'parceiro') continue;
    const contact = params.contacts.find((c) => c.id === rel.contactId);
    if (!contact || contact.archived) continue;

    if (rel.status === 'pendente' || rel.status === 'registado' || rel.status === 'contactado' || rel.status === 'em_formacao') {
      const refDate = rel.joinedAt || rel.createdAt;
      const ageDays = Math.floor((now.getTime() - new Date(refDate).getTime()) / (1000 * 60 * 60 * 24));
      if (ageDays >= 7 && !rel.activatedAt) {
        pushIfNew({
          recType: 'partner_never_activated',
          contextType: 'contact',
          contextId: rel.contactId,
          title: `Parceiro registado sem activação: ${contact.fullName}`,
          reason: `Registado há ${ageDays} dias (estado: ${rel.status}) sem activação comercial concluída.`,
          supportingData: { daysSinceJoined: ageDays, status: rel.status, relationshipId: rel.id },
          suggestedAction: rel.trainingCompleted
            ? 'Validar perfil e activar parceiro para iniciar indicações.'
            : 'Agendar formação inicial e definir meta para primeira indicação.',
          priority: 'alta',
          status: 'pendente',
          outcome: null,
          outcomeNotes: '',
        });
      }
    } else if (rel.status === 'inactivo' || rel.status === 'activo') {
      const partnerRefs = (params.referrals ?? []).filter((r) => r.partnerContactId === rel.contactId);
      const latestRefTime = partnerRefs.reduce(
        (max, r) => Math.max(max, new Date(r.referralDate).getTime() || 0),
        0
      );
      const latestLogTime = params.logs
        .filter((l) => l.contactId === rel.contactId)
        .reduce((max, l) => Math.max(max, new Date(l.occurredAt).getTime() || 0), 0);
      const lastActiveTime = Math.max(latestRefTime, latestLogTime, new Date(rel.activatedAt || rel.createdAt).getTime() || 0);
      const inactiveDays = Math.floor((now.getTime() - lastActiveTime) / (1000 * 60 * 60 * 24));
      if (rel.status === 'inactivo' || inactiveDays >= 21) {
        pushIfNew({
          recType: 'partner_inactive_alert',
          contextType: 'contact',
          contextId: rel.contactId,
          title: `Parceiro para reactivação: ${contact.fullName}`,
          reason:
            rel.status === 'inactivo'
              ? 'Parceiro marcado como inactivo sem acção recente de recuperação.'
              : `Sem indicações nem acompanhamento registado há ${inactiveDays} dias.`,
          supportingData: { inactiveDays, status: rel.status, referralsCount: partnerRefs.length },
          suggestedAction: 'Realizar chamada de acompanhamento, partilhar argumento de apoio e solicitar nova indicação.',
          priority: 'media',
          status: 'pendente',
          outcome: null,
          outcomeNotes: '',
        });
      }
    }
  }

  for (const ref of params.referrals ?? []) {
    if (ref.stageStatus !== 'indicado') continue;
    const ageDays = Math.floor((now.getTime() - new Date(ref.referralDate).getTime()) / (1000 * 60 * 60 * 24));
    if (ageDays >= 3) {
      const client = params.contacts.find((c) => c.id === ref.clientContactId);
      const partner = params.contacts.find((c) => c.id === ref.partnerContactId);
      pushIfNew({
        recType: 'referral_pending_followup',
        contextType: 'contact',
        contextId: ref.clientContactId,
        title: `Indicação sem oportunidade há ${ageDays} dias: ${client?.fullName ?? 'Cliente indicado'}`,
        reason: `Indicado por ${partner?.fullName ?? 'parceiro'} em ${ref.referralDate} e ainda não convertido em oportunidade.`,
        supportingData: { referralId: ref.id, partnerContactId: ref.partnerContactId, daysPending: ageDays },
        suggestedAction: 'Contactar cliente indicado e abrir oportunidade comercial mantendo atribuição ao parceiro.',
        priority: 'alta',
        status: 'pendente',
        outcome: null,
        outcomeNotes: '',
      });
    }
  }

  return recs;
}

export interface LearningMetrics {
  totalEvaluated: number;
  appliedCount: number;
  ignoredCount: number;
  positiveOutcomes: number;
  successRate: number;
  byType: Array<{
    recType: string;
    total: number;
    positive: number;
    neutral: number;
    negative: number;
    effectivenessRate: number;
  }>;
  boostByType: Record<string, number>;
}

// Componente 5: Motor de Aprendizagem (baseado exclusivamente em resultados registados)
export function computeLearningMetrics(
  recommendations: Pick<IntelligenceRecommendation, 'recType' | 'status' | 'outcome'>[]
): LearningMetrics {
  const evaluated = recommendations.filter((r) => r.status !== 'pendente');
  const applied = recommendations.filter((r) => r.status === 'aplicada');
  const ignored = recommendations.filter((r) => r.status === 'ignorada');
  const withOutcome = applied.filter((r) => Boolean(r.outcome));
  const positiveOutcomes = withOutcome.filter((r) => r.outcome === 'positivo').length;

  const typeMap = new Map<string, { total: number; positive: number; neutral: number; negative: number }>();
  for (const rec of withOutcome) {
    const cur = typeMap.get(rec.recType) ?? { total: 0, positive: 0, neutral: 0, negative: 0 };
    cur.total += 1;
    if (rec.outcome === 'positivo') cur.positive += 1;
    else if (rec.outcome === 'negativo') cur.negative += 1;
    else cur.neutral += 1;
    typeMap.set(rec.recType, cur);
  }

  const boostByType: Record<string, number> = {};
  const byType = Array.from(typeMap.entries()).map(([recType, stats]) => {
    const rate = stats.total > 0 ? Math.round((stats.positive / stats.total) * 100) : 0;
    // Regra determinística de ajuste: +0.5 se taxa >= 70%, -0.5 se taxa <= 25% com >= 2 registos
    if (stats.total >= 2) {
      boostByType[recType] = (stats.positive - stats.negative) / stats.total;
    } else {
      boostByType[recType] = 0;
    }
    return {
      recType,
      ...stats,
      effectivenessRate: rate,
    };
  });

  return {
    totalEvaluated: evaluated.length,
    appliedCount: applied.length,
    ignoredCount: ignored.length,
    positiveOutcomes,
    successRate: withOutcome.length > 0 ? Math.round((positiveOutcomes / withOutcome.length) * 100) : 0,
    byType,
    boostByType,
  };
}

export function computeScriptEffectiveness(scripts: Pick<Script, 'id' | 'title' | 'usageCount' | 'successCount'>[]) {
  return scripts
    .map((s) => ({
      ...s,
      conversionRate: s.usageCount > 0 ? Math.round((s.successCount / s.usageCount) * 100) : 0,
    }))
    .sort((a, b) => b.conversionRate - a.conversionRate || b.usageCount - a.usageCount);
}

export const DEFAULT_LEAD_STATUSES: Array<{ key: string; label: string }> = [
  { key: 'novo', label: 'Novo' },
  { key: 'por_contactar', label: 'Por contactar' },
  { key: 'em_contacto', label: 'Em contacto' },
  { key: 'qualificado', label: 'Qualificado' },
  { key: 'nao_qualificado', label: 'Não qualificado' },
  { key: 'convertido', label: 'Convertido' },
  { key: 'perdido', label: 'Perdido' },
];

export const DEFAULT_RELATIONSHIP_TYPES: Array<{ key: string; label: string }> = [
  { key: 'cliente', label: 'Cliente' },
  { key: 'potencial_cliente', label: 'Potencial Cliente' },
  { key: 'parceiro', label: 'Parceiro Comercial' },
  { key: 'potencial_parceiro', label: 'Potencial Parceiro' },
  { key: 'fornecedor', label: 'Fornecedor' },
];

export const DEFAULT_PARTNER_STATUSES: Array<{ key: string; label: string }> = [
  { key: 'pendente', label: 'Pendente' },
  { key: 'registado', label: 'Registado' },
  { key: 'contactado', label: 'Contactado' },
  { key: 'em_formacao', label: 'Em formação' },
  { key: 'activo', label: 'Activo' },
  { key: 'inactivo', label: 'Inactivo' },
  { key: 'suspenso', label: 'Suspenso' },
  { key: 'encerrado', label: 'Encerrado' },
];

export const RELATIONSHIP_TARGET_GROUPS: Array<{ key: string; label: string }> = [
  { key: 'todos', label: 'Todos os contactos' },
  { key: 'potencial_cliente', label: 'Potenciais clientes' },
  { key: 'cliente', label: 'Clientes activos' },
  { key: 'potencial_parceiro', label: 'Potenciais parceiros' },
  { key: 'parceiro_registado', label: 'Parceiros registados' },
  { key: 'parceiro_activo', label: 'Parceiros activos' },
  { key: 'parceiro_inactivo', label: 'Parceiros inactivos' },
];

export function getWorkspaceLeadStatuses(workspace?: Pick<Workspace, 'strategyConfig'> | null) {
  const custom = workspace?.strategyConfig?.leadStatuses;
  return Array.isArray(custom) && custom.length > 0 ? custom : DEFAULT_LEAD_STATUSES;
}

export function getWorkspaceRelationshipTypes(workspace?: Pick<Workspace, 'strategyConfig'> | null) {
  const custom = workspace?.strategyConfig?.relationshipTypes;
  return Array.isArray(custom) && custom.length > 0 ? custom : DEFAULT_RELATIONSHIP_TYPES;
}

export function getWorkspacePartnerStatuses(workspace?: Pick<Workspace, 'strategyConfig'> | null) {
  const custom = workspace?.strategyConfig?.partnerStatuses;
  const statuses = Array.isArray(custom) && custom.length > 0 ? [...custom] : [...DEFAULT_PARTNER_STATUSES];
  const contacted = statuses.find((status) => status.key === 'contactado') ?? { key: 'contactado', label: 'Contactado' };
  const withoutContacted = statuses.filter((status) => status.key !== 'contactado');
  const registeredIndex = withoutContacted.findIndex((status) => status.key === 'registado');
  withoutContacted.splice(registeredIndex >= 0 ? registeredIndex + 1 : 0, 0, contacted);
  return withoutContacted;
}

const DEFAULT_CHANNELS = ['WhatsApp', 'Email', 'Telefone', 'LinkedIn', 'Reunião Presencial'];

export function getWorkspaceChannels(workspace?: Pick<Workspace, 'strategyConfig'> | null) {
  const custom = workspace?.strategyConfig?.channels?.filter((c) => c.trim().length > 0);
  return custom && custom.length > 0 ? custom : DEFAULT_CHANNELS;
}

export function findDuplicateContact(
  candidate: { email?: string; phone?: string; whatsapp?: string },
  existingContacts: Contact[],
  excludeContactId?: string
): Contact | null {
  const email = (candidate.email || '').trim().toLowerCase();
  const phone = (candidate.phone || '').replace(/\s+/g, '');
  const whatsapp = (candidate.whatsapp || '').replace(/\s+/g, '');
  if (!email && !phone && !whatsapp) return null;

  return (
    existingContacts.find((c) => {
      if (c.id === excludeContactId || c.archived) return false;
      const cEmail = (c.email || '').trim().toLowerCase();
      const cPhone = (c.phone || '').replace(/\s+/g, '');
      const cWa = (c.whatsapp || '').replace(/\s+/g, '');
      if (email && cEmail && email === cEmail) return true;
      if (phone && phone.length >= 6 && (phone === cPhone || phone === cWa)) return true;
      if (whatsapp && whatsapp.length >= 6 && (whatsapp === cWa || whatsapp === cPhone)) return true;
      return false;
    }) ?? null
  );
}

export interface PartnerPerformanceRow {
  contact: Contact;
  relationship: ContactRelationship;
  referredClients: number;
  opportunitiesCreated: number;
  inNegotiation: number;
  closedSales: number;
  lostSales: number;
  salesVolume: number;
  conversionRate: number;
  lastActivityAt: string;
}

export function computePartnerPerformance(params: {
  contacts: Contact[];
  relationships: ContactRelationship[];
  referrals: Referral[];
  sales: Sale[];
  logs?: CommunicationLog[];
}): PartnerPerformanceRow[] {
  const contactById = new Map(params.contacts.map((c) => [c.id, c]));
  const validSales = params.sales.filter((s) => s.status !== 'cancelada');
  const saleById = new Map(validSales.map((s) => [s.id, s]));

  const partnerRels = params.relationships.filter((r) => r.relationshipType === 'parceiro');

  return partnerRels
    .map((rel) => {
      const contact = contactById.get(rel.contactId);
      if (!contact || contact.archived) return null;

      const partnerRefs = params.referrals.filter((r) => r.partnerContactId === rel.contactId);
      const referredClients = partnerRefs.length;

      let opportunitiesCreated = 0;
      let inNegotiation = 0;
      let closedSales = 0;
      let lostSales = 0;
      const countedSaleIds = new Set<string>();
      let salesVolume = 0;

      for (const ref of partnerRefs) {
        const linkedSale = ref.saleId ? saleById.get(ref.saleId) : undefined;

        if (ref.stageStatus !== 'indicado') {
          opportunitiesCreated += 1;
        }
        if (ref.stageStatus === 'em_negociacao') {
          inNegotiation += 1;
        }
        if (ref.stageStatus === 'concretizada' || linkedSale) {
          closedSales += 1;
          if (linkedSale && !countedSaleIds.has(linkedSale.id)) {
            countedSaleIds.add(linkedSale.id);
            salesVolume += Number(linkedSale.finalAmount) || 0;
          }
        }
        if (ref.stageStatus === 'perdida') {
          lostSales += 1;
        }
      }

      // Capturar também vendas atribuídas directamente ao parceiro sem registo prévio na tabela de indicações
      for (const sale of validSales) {
        if (sale.referredByContactId === rel.contactId && !countedSaleIds.has(sale.id)) {
          countedSaleIds.add(sale.id);
          closedSales += 1;
          salesVolume += Number(sale.finalAmount) || 0;
        }
      }

      const conversionRate =
        referredClients > 0 ? Math.round((closedSales / referredClients) * 100) : 0;

      const latestRefDate = partnerRefs.reduce(
        (max, r) => (r.referralDate > max ? r.referralDate : max),
        ''
      );
      const latestLogDate = (params.logs ?? [])
        .filter((l) => l.contactId === rel.contactId)
        .reduce((max, l) => {
          const d = l.occurredAt.slice(0, 10);
          return d > max ? d : max;
        }, '');
      const lastActivityAt =
        [latestRefDate, latestLogDate, rel.activatedAt, rel.joinedAt, rel.createdAt.slice(0, 10)]
          .filter(Boolean)
          .sort()
          .pop() ?? '';

      return {
        contact,
        relationship: rel,
        referredClients,
        opportunitiesCreated,
        inNegotiation,
        closedSales,
        lostSales,
        salesVolume,
        conversionRate,
        lastActivityAt,
      };
    })
    .filter((row): row is PartnerPerformanceRow => Boolean(row))
    .sort((a, b) => b.salesVolume - a.salesVolume || b.referredClients - a.referredClients);
}

export type GoalHealth =
  | 'futura'
  | 'sem_prazo'
  | 'no_ritmo'
  | 'atencao'
  | 'risco'
  | 'atingida'
  | 'expirada';

export interface GoalContribution {
  id: string;
  date: string;
  value: number;
  contactId?: string;
  memberId?: string;
  saleId?: string;
  referralId?: string;
}

export interface GoalProgressResult {
  actualValue: number;
  targetValue: number;
  progressPercent: number;
  remainingValue: number;
  achieved: boolean;
  health: GoalHealth;
  timeElapsedPercent: number;
  daysRemaining: number | null;
  expectedByNow: number;
  contributions: GoalContribution[];
}

export const GOAL_METRIC_LABELS: Record<Goal['metricKey'], string> = {
  novos_parceiros_inscritos: 'Novos parceiros inscritos',
  parceiros_activados: 'Parceiros activados',
  parceiros_produtivos: 'Parceiros produtivos',
  clientes_indicados: 'Clientes indicados',
  vendas_concretizadas: 'Vendas concretizadas',
  volume_vendas: 'Volume de vendas',
  taxa_conversao: 'Taxa de conversão (%)',
};

export const GOAL_HEALTH_META: Record<GoalHealth, { label: string; pillClass: string; barClass: string }> = {
  no_ritmo: { label: 'No ritmo', pillClass: 'bg-[#E6F7EE] text-[#0F7A43]', barClass: 'bg-[#0F9D58]' },
  atencao: { label: 'Atenção', pillClass: 'bg-[#FEF3C7] text-[#92400E]', barClass: 'bg-[#F5A623]' },
  risco: { label: 'Em risco', pillClass: 'bg-[#FDECEC] text-[#C81E1E]', barClass: 'bg-[#DC2626]' },
  atingida: { label: 'Atingida', pillClass: 'bg-[#E6F7EE] text-[#0F7A43]', barClass: 'bg-[#047857]' },
  futura: { label: 'Por iniciar', pillClass: 'bg-[#E8EFFF] text-[#2B509E]', barClass: 'bg-[#315AA6]' },
  expirada: { label: 'Período terminado', pillClass: 'bg-[#F3F4F6] text-[#6B7280]', barClass: 'bg-[#9CA3AF]' },
  sem_prazo: { label: 'Sem prazo', pillClass: 'bg-[#F3F4F6] text-[#6B7280]', barClass: 'bg-[#9CA3AF]' },
};

export function computeGoalProgress(
  goal: Goal,
  data: {
    members: WorkspaceMember[];
    relationships: ContactRelationship[];
    referrals: Referral[];
    sales: Sale[];
  }
): GoalProgressResult {
  const inPeriod = (dateStr: string | undefined | null) => {
    const d = (dateStr || '').slice(0, 10);
    if (!d) return false;
    return (!goal.periodStart || d >= goal.periodStart) && (!goal.periodEnd || d <= goal.periodEnd);
  };

  const teamMemberIds = new Set(
    goal.scope === 'equipa' && goal.teamName
      ? data.members
          .filter((m) => (m.teamName || '').toLowerCase() === goal.teamName.toLowerCase())
          .map((m) => m.id)
      : []
  );

  const matchesOwnerScope = (ownerMemberId?: string | null, partnerContactId?: string | null) => {
    if (goal.scope === 'global' || goal.scope === 'rede') return true;
    if (goal.scope === 'equipa') {
      return ownerMemberId ? teamMemberIds.has(ownerMemberId) : false;
    }
    // individual
    if (goal.partnerContactId) {
      return partnerContactId === goal.partnerContactId;
    }
    if (goal.ownerMemberId) {
      return ownerMemberId === goal.ownerMemberId;
    }
    return true;
  };

  const relsInScope = data.relationships.filter((r) => {
    if (goal.scope === 'individual' && goal.partnerContactId) {
      return r.contactId === goal.partnerContactId;
    }
    return matchesOwnerScope(r.ownerMemberId, r.contactId);
  });

  const refsInPeriod = data.referrals.filter(
    (r) =>
      inPeriod(r.referralDate || r.createdAt) &&
      matchesOwnerScope(r.ownerMemberId, r.partnerContactId)
  );

  const validSalesInPeriod = data.sales.filter((s) => {
    if (s.status === 'cancelada' || !inPeriod(s.saleDate || s.createdAt)) return false;
    if (goal.scope === 'rede' && !s.referredByContactId) return false;
    return matchesOwnerScope(s.ownerMemberId, s.referredByContactId);
  });

  const contributions: GoalContribution[] = [];
  let actualValue = 0;

  switch (goal.metricKey) {
    case 'novos_parceiros_inscritos': {
      const rows = relsInScope.filter(
        (r) => r.relationshipType === 'parceiro' && inPeriod(r.joinedAt || r.createdAt)
      );
      actualValue = rows.length;
      for (const r of rows) {
        contributions.push({
          id: r.id,
          date: (r.joinedAt || r.createdAt || '').slice(0, 10),
          value: 1,
          contactId: r.contactId,
          memberId: r.ownerMemberId ?? undefined,
        });
      }
      break;
    }
    case 'parceiros_activados': {
      const rows = relsInScope.filter(
        (r) =>
          r.relationshipType === 'parceiro' &&
          r.status === 'activo' &&
          inPeriod(r.activatedAt || r.joinedAt || r.createdAt)
      );
      actualValue = rows.length;
      for (const r of rows) {
        contributions.push({
          id: r.id,
          date: (r.activatedAt || r.joinedAt || r.createdAt || '').slice(0, 10),
          value: 1,
          contactId: r.contactId,
          memberId: r.ownerMemberId ?? undefined,
        });
      }
      break;
    }
    case 'parceiros_produtivos': {
      const productive = new Map<string, { lastDate: string; memberId?: string }>();
      for (const ref of refsInPeriod) {
        if (ref.stageStatus === 'concretizada') {
          const d = (ref.referralDate || ref.createdAt || '').slice(0, 10);
          const prev = productive.get(ref.partnerContactId);
          if (!prev || d > prev.lastDate) {
            productive.set(ref.partnerContactId, { lastDate: d, memberId: ref.ownerMemberId ?? undefined });
          }
        }
      }
      for (const s of validSalesInPeriod) {
        if (s.referredByContactId) {
          const d = (s.saleDate || s.createdAt || '').slice(0, 10);
          const prev = productive.get(s.referredByContactId);
          if (!prev || d > prev.lastDate) {
            productive.set(s.referredByContactId, { lastDate: d, memberId: s.ownerMemberId ?? undefined });
          }
        }
      }
      actualValue = productive.size;
      for (const [contactId, info] of productive) {
        contributions.push({ id: contactId, date: info.lastDate, value: 1, contactId, memberId: info.memberId });
      }
      break;
    }
    case 'clientes_indicados': {
      actualValue = refsInPeriod.length;
      for (const r of refsInPeriod) {
        contributions.push({
          id: r.id,
          date: (r.referralDate || r.createdAt || '').slice(0, 10),
          value: 1,
          contactId: r.partnerContactId ?? undefined,
          memberId: r.ownerMemberId ?? undefined,
          referralId: r.id,
        });
      }
      break;
    }
    case 'vendas_concretizadas': {
      actualValue = validSalesInPeriod.length;
      for (const s of validSalesInPeriod) {
        contributions.push({
          id: s.id,
          date: (s.saleDate || s.createdAt || '').slice(0, 10),
          value: 1,
          saleId: s.id,
          contactId: s.referredByContactId ?? undefined,
          memberId: s.ownerMemberId ?? undefined,
        });
      }
      break;
    }
    case 'volume_vendas': {
      actualValue = validSalesInPeriod.reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0);
      for (const s of validSalesInPeriod) {
        contributions.push({
          id: s.id,
          date: (s.saleDate || s.createdAt || '').slice(0, 10),
          value: Number(s.finalAmount) || 0,
          saleId: s.id,
          contactId: s.referredByContactId ?? undefined,
          memberId: s.ownerMemberId ?? undefined,
        });
      }
      break;
    }
    case 'taxa_conversao': {
      const wonRefs = refsInPeriod.filter((r) => r.stageStatus === 'concretizada').length;
      actualValue = refsInPeriod.length > 0 ? Math.round((wonRefs / refsInPeriod.length) * 100) : 0;
      for (const r of refsInPeriod) {
        contributions.push({
          id: r.id,
          date: (r.referralDate || r.createdAt || '').slice(0, 10),
          value: r.stageStatus === 'concretizada' ? 1 : 0,
          contactId: r.partnerContactId ?? undefined,
          memberId: r.ownerMemberId ?? undefined,
          referralId: r.id,
        });
      }
      break;
    }
  }

  contributions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const targetValue = Math.max(0, Number(goal.targetValue) || 0);
  const progressPercent =
    targetValue > 0 ? Math.min(100, Math.round((actualValue / targetValue) * 100)) : 0;
  const remainingValue = Math.max(0, targetValue - actualValue);
  const achieved = targetValue > 0 && actualValue >= targetValue;

  // Saúde da meta face ao tempo decorrido do período
  const DAY_MS = 86_400_000;
  const today = new Date().toISOString().slice(0, 10);
  const startD = (goal.periodStart || '').slice(0, 10);
  const endD = (goal.periodEnd || '').slice(0, 10);
  const totalDays = startD && endD
    ? Math.max(1, Math.round((new Date(`${endD}T00:00:00Z`).getTime() - new Date(`${startD}T00:00:00Z`).getTime()) / DAY_MS) + 1)
    : 0;
  const elapsedDays = totalDays
    ? Math.min(totalDays, Math.max(0, Math.round((new Date(`${today}T00:00:00Z`).getTime() - new Date(`${startD}T00:00:00Z`).getTime()) / DAY_MS) + 1))
    : 0;
  const timeElapsedPercent = totalDays > 0 ? Math.round((elapsedDays / totalDays) * 100) : 0;
  const daysRemaining = endD
    ? Math.round((new Date(`${endD}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / DAY_MS)
    : null;
  const expectedByNow = targetValue > 0 ? targetValue * (timeElapsedPercent / 100) : 0;

  let health: GoalHealth;
  if (achieved) {
    health = 'atingida';
  } else if (!startD || !endD) {
    health = 'sem_prazo';
  } else if (today < startD) {
    health = 'futura';
  } else if (today > endD) {
    health = 'expirada';
  } else if (expectedByNow <= 0 || actualValue >= expectedByNow) {
    health = 'no_ritmo';
  } else {
    const ratio = expectedByNow > 0 ? actualValue / expectedByNow : 0;
    health = ratio >= 0.6 ? 'atencao' : 'risco';
  }

  return {
    actualValue,
    targetValue,
    progressPercent,
    remainingValue,
    achieved,
    health,
    timeElapsedPercent,
    daysRemaining,
    expectedByNow,
    contributions,
  };
}

export interface PartnerNetworkReport {
  totalCandidates: number;
  totalPartners: number;
  registeredPartners: number;
  activePartners: number;
  inactivePartners: number;
  productivePartners: number;
  neverActivatedPartners: PartnerPerformanceRow[];
  becameInactivePartners: PartnerPerformanceRow[];
  topReferrers: PartnerPerformanceRow[];
  topConverters: PartnerPerformanceRow[];
  recruitmentFunnel: {
    pipelineName: string;
    totalProcesses: number;
    wonCount: number;
    lostCount: number;
    efficiencyRate: number;
    dropOffStageName: string | null;
    stages: Array<{ stageName: string; count: number; position: number }>;
  };
  periodComparison: {
    currentReferrals: number;
    previousReferrals: number;
    referralsDeltaPct: number;
    currentPartnerRevenue: number;
    previousPartnerRevenue: number;
    revenueDeltaPct: number;
  };
}

export function analyzePartnerNetwork(params: {
  nowIso?: string;
  contacts: Contact[];
  relationships: ContactRelationship[];
  referrals: Referral[];
  sales: Sale[];
  logs?: CommunicationLog[];
}): PartnerNetworkReport {
  const now = params.nowIso ? new Date(params.nowIso) : new Date();
  const performance = computePartnerPerformance(params);

  const totalCandidates = params.relationships.filter(
    (r) => r.relationshipType === 'potencial_parceiro' && r.status !== 'encerrado'
  ).length;
  const partnerRels = params.relationships.filter((r) => r.relationshipType === 'parceiro');
  const registeredPartners = partnerRels.filter(
    (r) => r.status === 'pendente' || r.status === 'registado' || r.status === 'contactado' || r.status === 'em_formacao'
  ).length;
  const activePartners = partnerRels.filter((r) => r.status === 'activo').length;
  const inactivePartners = partnerRels.filter(
    (r) => r.status === 'inactivo' || r.status === 'suspenso'
  ).length;
  const productivePartners = performance.filter((p) => p.closedSales > 0).length;

  const neverActivatedPartners = performance.filter((p) => {
    const isPendingActivation =
      p.relationship.status === 'pendente' ||
      p.relationship.status === 'registado' ||
      p.relationship.status === 'contactado' ||
      p.relationship.status === 'em_formacao';
    if (!isPendingActivation || p.relationship.activatedAt) return false;
    const joined = new Date(p.relationship.joinedAt || p.relationship.createdAt).getTime();
    const ageDays = Math.floor((now.getTime() - joined) / (1000 * 60 * 60 * 24));
    return ageDays >= 7;
  });

  const becameInactivePartners = performance.filter((p) => {
    if (p.relationship.status === 'inactivo' || p.relationship.status === 'suspenso') return true;
    if (p.relationship.status !== 'activo') return false;
    if (!p.lastActivityAt) return true;
    const daysSince = Math.floor((now.getTime() - new Date(p.lastActivityAt).getTime()) / (1000 * 60 * 60 * 24));
    return daysSince >= 21;
  });

  const topReferrers = [...performance]
    .filter((p) => p.referredClients > 0)
    .sort((a, b) => b.referredClients - a.referredClients || b.salesVolume - a.salesVolume)
    .slice(0, 5);

  const topConverters = [...performance]
    .filter((p) => p.referredClients > 0)
    .sort((a, b) => b.conversionRate - a.conversionRate || b.closedSales - a.closedSales)
    .slice(0, 5);

  // Funil de recrutamento (derivado do estado das relações de parceria)
  const recTotalProcesses = registeredPartners + activePartners + inactivePartners;
  const recWon = activePartners;
  const recLost = inactivePartners;
  const recStagesSummary = [
    { stageName: 'Candidatos', position: 1, count: totalCandidates },
    { stageName: 'Inscritos', position: 2, count: registeredPartners },
    { stageName: 'Activos', position: 3, count: activePartners },
    { stageName: 'Produtivos', position: 4, count: productivePartners },
  ];

  // Etapa de retenção: maior queda de processos face à etapa anterior
  let dropOffStageName: string | null = null;
  let maxDropOff = 0;
  for (let i = 1; i < recStagesSummary.length; i += 1) {
    const drop = recStagesSummary[i - 1].count - recStagesSummary[i].count;
    if (drop > maxDropOff) {
      maxDropOff = drop;
      dropOffStageName = recStagesSummary[i - 1].stageName;
    }
  }

  // Comparação entre últimos 30 dias e 30 dias anteriores
  const d30Ago = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const d60Ago = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const todayStr = now.toISOString().slice(0, 10);

  const currentReferrals = params.referrals.filter(
    (r) => r.referralDate >= d30Ago && r.referralDate <= todayStr
  ).length;
  const previousReferrals = params.referrals.filter(
    (r) => r.referralDate >= d60Ago && r.referralDate < d30Ago
  ).length;
  const referralsDeltaPct =
    previousReferrals > 0
      ? Math.round(((currentReferrals - previousReferrals) / previousReferrals) * 100)
      : currentReferrals > 0
        ? 100
        : 0;

  const partnerSales = params.sales.filter((s) => s.status !== 'cancelada' && Boolean(s.referredByContactId));
  const currentPartnerRevenue = partnerSales
    .filter((s) => s.saleDate >= d30Ago && s.saleDate <= todayStr)
    .reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0);
  const previousPartnerRevenue = partnerSales
    .filter((s) => s.saleDate >= d60Ago && s.saleDate < d30Ago)
    .reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0);
  const revenueDeltaPct =
    previousPartnerRevenue > 0
      ? Math.round(((currentPartnerRevenue - previousPartnerRevenue) / previousPartnerRevenue) * 100)
      : currentPartnerRevenue > 0
        ? 100
        : 0;

  return {
    totalCandidates,
    totalPartners: partnerRels.length,
    registeredPartners,
    activePartners,
    inactivePartners,
    productivePartners,
    neverActivatedPartners,
    becameInactivePartners,
    topReferrers,
    topConverters,
    recruitmentFunnel: {
      pipelineName: 'Recrutamento de Parceiros',
      totalProcesses: recTotalProcesses,
      wonCount: recWon,
      lostCount: recLost,
      efficiencyRate: recTotalProcesses > 0 ? Math.round((recWon / recTotalProcesses) * 100) : 0,
      dropOffStageName,
      stages: recStagesSummary,
    },
    periodComparison: {
      currentReferrals,
      previousReferrals,
      referralsDeltaPct,
      currentPartnerRevenue,
      previousPartnerRevenue,
      revenueDeltaPct,
    },
  };
}

export interface ContextualDashboardSummary {
  activeRoleView: 'vendedor' | 'coordenador_parceiros' | 'administrador';
  seller: {
    activeContacts: number;
    openReferrals: number;
    negotiationValue: number;
    pendingTasks: number;
    closedSalesCount: number;
    closedSalesRevenue: number;
    conversionRate: number | null;
  };
  partnerCoordinator: {
    totalCandidates: number;
    registeredPartners: number;
    activePartners: number;
    inactivePartners: number;
    newReferrals: number;
    partnerOriginatedSales: number;
    partnerOriginatedRevenue: number;
    partnerConversionRate: number | null;
  };
  admin: {
    globalRevenue: number;
    partnerShareRevenue: number;
    directShareRevenue: number;
    teamBreakdown: Array<{ teamName: string; salesCount: number; revenue: number; openReferrals: number }>;
    ownerBreakdown: Array<{ memberId: string; fullName: string; role: string; salesCount: number; revenue: number; referralsCount: number }>;
  };
}

export function computeContextualDashboardStats(params: {
  roleView: 'vendedor' | 'coordenador_parceiros' | 'administrador';
  memberId?: string;
  members: WorkspaceMember[];
  contacts: Contact[];
  sales: Sale[];
  tasks: Task[];
  relationships: ContactRelationship[];
  referrals: Referral[];
}): ContextualDashboardSummary {
  const validSales = params.sales.filter((s) => s.status !== 'cancelada');

  // Vendedor scope
  const sellerContacts = (
    params.memberId ? params.contacts.filter((c) => c.ownerMemberId === params.memberId) : params.contacts
  ).filter((c) => !c.archived);
  const sellerReferrals = params.referrals.filter(
    (r) => !params.memberId || r.ownerMemberId === params.memberId
  );
  const openSellerReferrals = sellerReferrals.filter(
    (r) => r.stageStatus !== 'concretizada' && r.stageStatus !== 'perdida'
  );
  const sellerSales = validSales.filter(
    (s) => !params.memberId || s.ownerMemberId === params.memberId
  );
  const sellerTasks = params.tasks.filter(
    (t) =>
      (t.status === 'pendente' || t.status === 'em_andamento' || t.status === 'atrasada') &&
      (!params.memberId || t.ownerMemberId === params.memberId)
  );
  const sellerNegotiationValue = sellerSales
    .filter((s) => s.status === 'pendente' || s.status === 'parcial')
    .reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0);
  const sellerWonReferrals = sellerReferrals.filter((r) => r.stageStatus === 'concretizada').length;

  // Coordenador de Parceiros
  const candidates = params.relationships.filter(
    (r) => r.relationshipType === 'potencial_parceiro' && r.status !== 'encerrado'
  ).length;
  const partnerRels = params.relationships.filter((r) => r.relationshipType === 'parceiro');
  const registeredPartners = partnerRels.filter(
    (r) => r.status === 'pendente' || r.status === 'registado' || r.status === 'contactado' || r.status === 'em_formacao'
  ).length;
  const activePartners = partnerRels.filter((r) => r.status === 'activo').length;
  const inactivePartners = partnerRels.filter(
    (r) => r.status === 'inactivo' || r.status === 'suspenso'
  ).length;
  const partnerSales = validSales.filter((s) => Boolean(s.referredByContactId));
  const partnerWonRefs = params.referrals.filter((r) => r.stageStatus === 'concretizada').length;

  // Administrador
  const globalRevenue = validSales.reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0);
  const partnerShareRevenue = partnerSales.reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0);
  const directShareRevenue = Math.max(0, globalRevenue - partnerShareRevenue);

  const memberMap = new Map(params.members.map((m) => [m.id, m]));
  const teamMap = new Map<string, { salesCount: number; revenue: number; openReferrals: number }>();
  for (const m of params.members) {
    const tName = (m.teamName || 'Equipa Principal').trim();
    if (!teamMap.has(tName)) teamMap.set(tName, { salesCount: 0, revenue: 0, openReferrals: 0 });
  }
  for (const s of validSales) {
    const m = s.ownerMemberId ? memberMap.get(s.ownerMemberId) : undefined;
    const tName = (m?.teamName || 'Equipa Principal').trim();
    const cur = teamMap.get(tName) ?? { salesCount: 0, revenue: 0, openReferrals: 0 };
    cur.salesCount += 1;
    cur.revenue += Number(s.finalAmount) || 0;
    teamMap.set(tName, cur);
  }
  for (const r of params.referrals) {
    if (r.stageStatus === 'concretizada' || r.stageStatus === 'perdida') continue;
    const m = r.ownerMemberId ? memberMap.get(r.ownerMemberId) : undefined;
    const tName = (m?.teamName || 'Equipa Principal').trim();
    const cur = teamMap.get(tName) ?? { salesCount: 0, revenue: 0, openReferrals: 0 };
    cur.openReferrals += 1;
    teamMap.set(tName, cur);
  }

  const ownerBreakdown = params.members
    .filter((m) => m.status !== 'inativo')
    .map((m) => {
      const mSales = validSales.filter((s) => s.ownerMemberId === m.id);
      return {
        memberId: m.id,
        fullName: m.fullName,
        role: m.role,
        salesCount: mSales.length,
        revenue: mSales.reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0),
        referralsCount: params.referrals.filter((r) => r.ownerMemberId === m.id).length,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.salesCount - a.salesCount);

  return {
    activeRoleView: params.roleView,
    seller: {
      activeContacts: sellerContacts.length,
      openReferrals: openSellerReferrals.length,
      negotiationValue: sellerNegotiationValue,
      pendingTasks: sellerTasks.length,
      closedSalesCount: sellerSales.length,
      closedSalesRevenue: sellerSales.reduce((sum, s) => sum + (Number(s.finalAmount) || 0), 0),
      conversionRate:
        sellerReferrals.length > 0
          ? Math.round((sellerWonReferrals / sellerReferrals.length) * 100)
          : null,
    },
    partnerCoordinator: {
      totalCandidates: candidates,
      registeredPartners,
      activePartners,
      inactivePartners,
      newReferrals: params.referrals.length,
      partnerOriginatedSales: partnerSales.length,
      partnerOriginatedRevenue: partnerShareRevenue,
      partnerConversionRate:
        params.referrals.length > 0
          ? Math.round((partnerWonRefs / params.referrals.length) * 100)
          : null,
    },
    admin: {
      globalRevenue,
      partnerShareRevenue,
      directShareRevenue,
      teamBreakdown: Array.from(teamMap.entries()).map(([teamName, stats]) => ({ teamName, ...stats })),
      ownerBreakdown,
    },
  };
}
