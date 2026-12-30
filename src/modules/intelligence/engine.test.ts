import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMarketPatterns,
  analyzePartnerNetwork,
  computeContextualDashboardStats,
  computeGoalProgress,
  computeLearningMetrics,
  computePartnerPerformance,
  DEFAULT_LEAD_STATUSES,
  findDuplicateContact,
  generateRecommendations,
  getWorkspaceLeadStatuses,
} from './engine';
import { hasPermission } from '../../lib/rbac';
import type {
  Contact,
  ContactRelationship,
  Goal,
  IntelligenceRecommendation,
  Referral,
  Sale,
  Task,
  WorkspaceMember,
} from '../../types/crm';

function buildContact(overrides: Partial<Contact> & { id: string }): Contact {
  return {
    workspaceId: 'w1',
    fullName: 'Contacto',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    province: 'Luanda',
    municipality: 'Belas',
    country: 'Angola',
    profession: '',
    jobTitle: '',
    sector: '',
    source: '',
    interests: [],
    notes: '',
    tags: [],
    archived: false,
    createdAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function buildSale(overrides: Partial<Sale> & { id: string }): Sale {
  return {
    workspaceId: 'w1',
    saleNumber: 'V-000',
    contactId: 'c1',
    grossAmount: 0,
    discountAmount: 0,
    finalAmount: 0,
    paidAmount: 0,
    currency: 'AOA',
    saleDate: '2026-12-05',
    status: 'pago',
    notes: '',
    items: [],
    createdAt: '2026-12-05T10:00:00Z',
    ...overrides,
  };
}

function buildReferral(overrides: Partial<Referral> & { id: string }): Referral {
  return {
    workspaceId: 'w1',
    partnerContactId: 'c-parceiro',
    clientContactId: 'c-cliente',
    referralDate: '2026-12-02',
    stageStatus: 'indicado',
    notes: '',
    createdAt: '2026-12-02T10:00:00Z',
    ...overrides,
  };
}

function buildRelationship(overrides: Partial<ContactRelationship> & { id: string }): ContactRelationship {
  return {
    workspaceId: 'w1',
    contactId: 'c1',
    relationshipType: 'cliente',
    status: 'activo',
    source: 'Directo',
    nextAction: '',
    notes: '',
    joinedAt: '2026-12-01',
    activatedAt: '2026-12-01',
    trainingCompleted: false,
    trainingNotes: '',
    createdAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

test('Análise de padrões respeita guarda de suficiência de dados', () => {
  const insufficient = analyzeMarketPatterns({
    contacts: [],
    referrals: [],
    sales: [],
    objections: [],
  });
  assert.equal(insufficient.hasSufficientData, false);
  assert.ok(insufficient.insufficiencyReason);
});

test('Análise de padrões cruza contactos, origens e vendas por sector', () => {
  const contacts: Contact[] = [
    buildContact({ id: 'c1', fullName: 'Carlos Neto', jobTitle: 'Director Geral', sector: 'Logística', source: 'Indicação' }),
    buildContact({ id: 'c2', fullName: 'Marta Silva', jobTitle: 'Directora Comercial', sector: 'Logística', source: 'LinkedIn' }),
    buildContact({ id: 'c3', fullName: 'Paulo Reis', jobTitle: 'Gestor', sector: 'Consultoria', source: 'Evento' }),
  ];
  const sales: Sale[] = [
    buildSale({ id: 'sale-1', contactId: 'c1', finalAmount: 500000, status: 'pago' }),
    buildSale({ id: 'sale-2', contactId: 'c2', finalAmount: 300000, status: 'pendente' }),
    buildSale({ id: 'sale-3', contactId: 'c3', finalAmount: 200000, status: 'pago' }),
    buildSale({ id: 'sale-4', contactId: 'c1', finalAmount: 900000, status: 'cancelada' }),
  ];

  const report = analyzeMarketPatterns({ contacts, referrals: [], sales, objections: [] });

  assert.equal(report.hasSufficientData, true);
  assert.equal(report.insufficiencyReason, null);
  assert.equal(report.topSectors[0]?.sector, 'Logística');
  assert.equal(report.topSectors[0]?.totalContacts, 2);
  assert.equal(report.topSectors[0]?.salesCount, 2);
  assert.equal(report.averageSaleValue, 333333);
  assert.equal(report.sampleSummary.sales, 3);
  assert.equal(report.sampleSummary.contacts, 3);
  assert.equal(report.topSources.find((s) => s.source === 'Indicação')?.salesCount, 1);
  assert.equal(report.overallConversionRate, 100);
});

test('Motor de recomendações e aprendizagem ajustam prioridades por resultados reais', () => {
  const tasks: Task[] = [
    {
      id: 't1',
      workspaceId: 'w1',
      title: 'Ligar para cliente',
      description: '',
      taskType: 'chamada',
      dueDate: '2026-12-01',
      dueTime: '10:00',
      priority: 'alta',
      status: 'pendente',
      createdAt: '2026-11-28T10:00:00Z',
    },
  ];
  const recs = generateRecommendations({
    nowIso: '2026-12-09T10:00:00Z',
    stagnationDays: 7,
    contacts: [],
    tasks,
    logs: [],
  });
  assert.equal(recs.some((r) => r.recType === 'overdue_task'), true);

  const learning = computeLearningMetrics([
    { recType: 'contact_no_first_touch', status: 'aplicada', outcome: 'positivo' },
    { recType: 'contact_no_first_touch', status: 'aplicada', outcome: 'positivo' },
    { recType: 'overdue_task', status: 'ignorada', outcome: null },
  ]);
  assert.equal(learning.appliedCount, 2);
  assert.equal(learning.successRate, 100);
  assert.equal(learning.boostByType['contact_no_first_touch'], 1);
});

test('recommendation generator does not recreate a resolved item for the same context', () => {
  const contact = buildContact({ id: 'contact-resolved', fullName: 'Contacto de teste', createdAt: '2026-12-01T00:00:00.000Z' });
  const resolved = {
    id: 'rec-resolved',
    workspaceId: 'w1',
    recType: 'contact_no_first_touch',
    contextType: 'contact',
    contextId: contact.id,
    title: 'Primeira abordagem pendente',
    reason: 'Já tratado',
    supportingData: {},
    suggestedAction: 'Nenhuma',
    priority: 'media',
    status: 'aplicada',
    outcome: 'positivo',
    outcomeNotes: 'Executada',
    createdAt: '2026-12-03T00:00:00.000Z',
    resolvedAt: '2026-12-04T00:00:00.000Z',
  } as IntelligenceRecommendation;

  const recommendations = generateRecommendations({
    nowIso: '2026-12-05T10:00:00.000Z',
    stagnationDays: 7,
    contacts: [contact],
    tasks: [],
    logs: [],
    existingRecommendations: [resolved],
  });
  assert.equal(recommendations.some((recommendation) => recommendation.contextId === contact.id), false);
});

test('Permissões RBAC funcionam rigorosamente', () => {
  assert.equal(
    hasPermission({ role: 'assistente', customPermissions: [], status: 'ativo' }, 'users.manage'),
    false
  );
  assert.equal(
    hasPermission({ role: 'administrador', customPermissions: [], status: 'ativo' }, 'users.manage'),
    true
  );
  assert.equal(
    hasPermission({ role: 'assistente', customPermissions: [], status: 'ativo' }, 'intelligence.manage'),
    false
  );
  assert.equal(
    hasPermission({ role: 'administrador', customPermissions: [], status: 'ativo' }, 'partnerReports.review'),
    true
  );
});

test('Detecção de duplicados e estados personalizados de leads', () => {
  const contacts: Contact[] = [
    buildContact({ id: 'c-match', fullName: 'Ana Sousa', phone: '+244 923 111 000', whatsapp: '+244 923 111 000', email: 'ana@alfa.ao' }),
    buildContact({ id: 'c-unlinked', fullName: 'Pedro Lima', phone: '+244 923 222 000', email: 'pedro@micro.ao' }),
  ];

  assert.equal(findDuplicateContact({ email: 'ANA@ALFA.AO' }, contacts)?.id, 'c-match');
  assert.equal(findDuplicateContact({ phone: '+244923111000' }, contacts)?.id, 'c-match');
  assert.equal(findDuplicateContact({ email: 'novo@empresa.ao' }, contacts), null);

  assert.equal(getWorkspaceLeadStatuses(null).length, DEFAULT_LEAD_STATUSES.length);
  assert.equal(
    getWorkspaceLeadStatuses({
      strategyConfig: {
        channels: [],
        qualificationNotes: '',
        stagnationDays: 7,
        leadStatuses: [{ key: 'em_teste', label: 'Em teste' }],
      },
    })[0]?.key,
    'em_teste'
  );
});

test('Relacionamentos múltiplos, atribuição de indicações e desempenho de parceiros', () => {
  const partnerContact = buildContact({
    id: 'c-parceiro',
    fullName: 'Joana Mendes',
    jobTitle: 'Directora',
    sector: 'Consultoria',
    source: 'Evento',
    ownerMemberId: 'm-coord',
    tags: ['Parceiro Ouro'],
    createdAt: '2026-10-01T10:00:00Z',
  });
  const clientContact = buildContact({
    id: 'c-cliente',
    fullName: 'Kiala Transportes',
    jobTitle: 'CEO',
    sector: 'Logística',
    source: 'Indicação de Parceiro',
    ownerMemberId: 'm-vendedor',
    createdAt: '2026-12-01T10:00:00Z',
  });

  // Mesmo contacto assume dois relacionamentos simultâneos: cliente e parceiro
  const relationships: ContactRelationship[] = [
    buildRelationship({
      id: 'rel-1',
      contactId: 'c-parceiro',
      relationshipType: 'cliente',
      status: 'activo',
      ownerMemberId: 'm-vendedor',
      joinedAt: '2026-09-01',
      activatedAt: '2026-09-02',
      createdAt: '2026-09-01T10:00:00Z',
    }),
    buildRelationship({
      id: 'rel-2',
      contactId: 'c-parceiro',
      relationshipType: 'parceiro',
      status: 'activo',
      source: 'Programa Afiliados',
      ownerMemberId: 'm-coord',
      nextAction: 'Solicitar novas indicações',
      joinedAt: '2026-10-01',
      activatedAt: '2026-10-10',
      trainingCompleted: true,
      trainingNotes: 'Formação concluída',
      createdAt: '2026-10-01T10:00:00Z',
    }),
    buildRelationship({
      id: 'rel-3',
      contactId: 'c-cliente',
      relationshipType: 'parceiro',
      status: 'registado',
      source: 'Recrutamento Directo',
      ownerMemberId: 'm-coord',
      nextAction: 'Agendar formação',
      joinedAt: '2026-11-15',
      activatedAt: '',
      createdAt: '2026-11-15T10:00:00Z',
    }),
  ];

  const referrals: Referral[] = [
    buildReferral({
      id: 'ref-1',
      saleId: 'sale-1',
      ownerMemberId: 'm-vendedor', // Vendedor diferente do coordenador do parceiro!
      referralDate: '2026-12-02',
      stageStatus: 'concretizada',
    }),
    buildReferral({
      id: 'ref-2',
      ownerMemberId: 'm-vendedor',
      referralDate: '2026-12-03',
      stageStatus: 'indicado', // Indicação pura NÃO é venda!
    }),
  ];

  const sales: Sale[] = [
    buildSale({
      id: 'sale-1',
      contactId: 'c-cliente',
      referredByContactId: 'c-parceiro',
      grossAmount: 500000,
      finalAmount: 500000,
      paidAmount: 500000,
      ownerMemberId: 'm-vendedor',
    }),
  ];

  const perf = computePartnerPerformance({
    contacts: [partnerContact, clientContact],
    relationships,
    referrals,
    sales,
  });

  const joana = perf.find((p) => p.contact.id === 'c-parceiro');
  assert.ok(joana);
  assert.equal(joana.referredClients, 2);
  assert.equal(joana.opportunitiesCreated, 1); // Apenas a indicação avançou para além do estado inicial
  assert.equal(joana.closedSales, 1); // Apenas 1 venda concretizada, a 2ª indicação não conta como venda
  assert.equal(joana.salesVolume, 500000); // Origem preservada mesmo sendo fechada por m-vendedor
  assert.equal(joana.conversionRate, 50);

  // Recomendações automáticas de parceiros registados nunca activados e indicações pendentes
  const partnerRecs = generateRecommendations({
    nowIso: '2026-12-09T10:00:00Z',
    stagnationDays: 7,
    contacts: [partnerContact, clientContact],
    tasks: [],
    logs: [],
    relationships,
    referrals,
  });
  assert.equal(partnerRecs.some((r) => r.recType === 'partner_never_activated'), true);
  assert.equal(partnerRecs.some((r) => r.recType === 'referral_pending_followup'), true);
});

test('Metas calculam progresso automático, rede de parceiros e dashboard adaptam por perfil', () => {
  const members: WorkspaceMember[] = [
    {
      id: 'm1',
      workspaceId: 'w1',
      invitedEmail: 'ana@sci.ao',
      fullName: 'Ana Silva',
      role: 'vendedor',
      teamName: 'Equipa Norte',
      customPermissions: [],
      status: 'ativo',
    },
    {
      id: 'm2',
      workspaceId: 'w1',
      invitedEmail: 'rui@sci.ao',
      fullName: 'Rui Costa',
      role: 'coordenador_parceiros',
      teamName: 'Rede Parceiros',
      customPermissions: [],
      status: 'ativo',
    },
  ];

  const relationships: ContactRelationship[] = [
    buildRelationship({
      id: 'r1',
      contactId: 'c1',
      relationshipType: 'parceiro',
      status: 'activo',
      source: 'Evento',
      ownerMemberId: 'm2',
      joinedAt: '2026-12-02',
      activatedAt: '2026-12-04',
      trainingCompleted: true,
      createdAt: '2026-12-02T10:00:00Z',
    }),
  ];

  const referrals: Referral[] = [
    buildReferral({
      id: 'ref1',
      partnerContactId: 'c1',
      clientContactId: 'c2',
      ownerMemberId: 'm1',
      referralDate: '2026-12-05',
      stageStatus: 'concretizada',
      createdAt: '2026-12-05T10:00:00Z',
    }),
  ];

  const sales: Sale[] = [
    buildSale({
      id: 's1',
      contactId: 'c2',
      referredByContactId: 'c1',
      grossAmount: 300000,
      finalAmount: 300000,
      paidAmount: 300000,
      saleNumber: 'V-10',
      saleDate: '2026-12-06',
      ownerMemberId: 'm1',
      createdAt: '2026-12-06T10:00:00Z',
    }),
  ];

  const teamVolumeGoal: Goal = {
    id: 'g1',
    workspaceId: 'w1',
    title: 'Volume Equipa Norte',
    metricKey: 'volume_vendas',
    scope: 'equipa',
    teamName: 'Equipa Norte',
    targetValue: 600000,
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    status: 'activa',
    notes: '',
    createdAt: '2026-12-01T10:00:00Z',
  };

  const progress = computeGoalProgress(teamVolumeGoal, {
    members,
    relationships,
    referrals,
    sales,
  });
  assert.equal(progress.actualValue, 300000);
  assert.equal(progress.progressPercent, 50);
  assert.equal(progress.achieved, false);

  const networkGoal: Goal = {
    id: 'g2',
    workspaceId: 'w1',
    title: 'Parceiros Activados',
    metricKey: 'parceiros_activados',
    scope: 'rede',
    teamName: '',
    targetValue: 1,
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    status: 'activa',
    notes: '',
    createdAt: '2026-12-01T10:00:00Z',
  };
  const netProgress = computeGoalProgress(networkGoal, {
    members,
    relationships,
    referrals,
    sales,
  });
  assert.equal(netProgress.actualValue, 1);
  assert.equal(netProgress.achieved, true);

  const networkReport = analyzePartnerNetwork({
    nowIso: '2026-12-09T10:00:00Z',
    contacts: [buildContact({ id: 'c1', fullName: 'Parceiro A', createdAt: '2026-12-01T00:00:00Z' })],
    relationships,
    referrals,
    sales,
  });
  assert.equal(networkReport.activePartners, 1);
  assert.equal(networkReport.productivePartners, 1);
  assert.equal(networkReport.recruitmentFunnel.totalProcesses, 1);
  assert.equal(networkReport.recruitmentFunnel.efficiencyRate, 100);
  assert.equal(networkReport.recruitmentFunnel.stages.length, 4);

  const dash = computeContextualDashboardStats({
    roleView: 'coordenador_parceiros',
    memberId: 'm2',
    members,
    contacts: [],
    sales,
    tasks: [],
    relationships,
    referrals,
  });
  assert.equal(dash.partnerCoordinator.partnerOriginatedRevenue, 300000);
  assert.equal(dash.admin.ownerBreakdown.length, 2);
  assert.equal(dash.admin.teamBreakdown.length, 2);
});
