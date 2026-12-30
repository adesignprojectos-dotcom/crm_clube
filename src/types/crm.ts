export type RoleType =
  | 'administrador'
  | 'coordenador_comercial'
  | 'gestor_comercial'
  | 'coordenador_parceiros'
  | 'gestor_equipa'
  | 'vendedor'
  | 'assistente';

export type PermissionKey =
  | 'contacts.view'
  | 'contacts.create'
  | 'contacts.edit'
  | 'intelligence.view'
  | 'intelligence.manage'
  | 'contacts.delete'
  | 'partners.view'
  | 'partners.manage'
  | 'referrals.manage'
  | 'sales.view'
  | 'sales.manage'
  | 'goals.view'
  | 'goals.manage'
  | 'team.view_results'
  | 'reports.view'
  | 'partnerReports.review'
  | 'users.manage'
  | 'settings.manage'
  | 'attendance.view'
  | 'attendance.manage';

export interface Workspace {
  id: string;
  name: string;
  sector: string;
  description: string;
  location: string;
  currency: string;
  timezone?: string;
  phone: string;
  email: string;
  website: string;
  businessAreas: string[];
  targetAudienceConfig: {
    sectors: string[];
    companySizes: string[];
    decisionRoles: string[];
  };
  strategyConfig: {
    channels: string[];
    qualificationNotes: string;
    stagnationDays: number;
    contactsImportLimit?: number;
    logoDataUrl?: string;
    leadStatuses?: Array<{ key: string; label: string }>;
    relationshipTypes?: Array<{ key: string; label: string }>;
    partnerStatuses?: Array<{ key: string; label: string }>;
    attendanceSchedule?: AttendanceSchedule;
    shifts?: AttendanceShift[];
    positions?: string[];
  };
  createdAt?: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId?: string | null;
  invitedEmail: string;
  fullName: string;
  role: RoleType;
  teamName?: string;
  position?: string;
  phone?: string;
  shiftId?: string | null;
  supervisorMemberId?: string | null;
  customPermissions: PermissionKey[];
  status: 'ativo' | 'convidado' | 'inativo';
  createdAt?: string;
}

export interface Contact {
  id: string;
  workspaceId: string;
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  province: string;
  municipality: string;
  country: string;
  profession: string;
  jobTitle: string;
  sector: string;
  source: string;
  interests: string[];
  notes: string;
  nextAction?: string;
  tags: string[];
  ownerMemberId?: string | null;
  archived: boolean;
  lastInteractionAt?: string | null;
  createdAt: string;
}

export type BaseRelationshipType =
  | 'cliente'
  | 'potencial_cliente'
  | 'parceiro'
  | 'potencial_parceiro'
  | 'fornecedor'
  | (string & {});

export type PartnerActivationStatus =
  | 'pendente'
  | 'registado'
  | 'contactado'
  | 'em_formacao'
  | 'activo'
  | 'inactivo'
  | 'suspenso'
  | 'encerrado'
  | (string & {});

export type PartnerJourneyStage =
  | 'cadastrar'
  | 'acolher'
  | 'integrar'
  | 'preparar'
  | 'capacitar'
  | 'activar'
  | 'primeira_venda'
  | 'desenvolver'
  | 'fidelizar'
  | 'validar_migracao';

export interface ContactRelationship {
  id: string;
  workspaceId: string;
  contactId: string;
  companyId?: string | null;
  relationshipType: BaseRelationshipType;
  status: PartnerActivationStatus | (string & {});
  source: string;
  ownerMemberId?: string | null;
  nextAction: string;
  notes: string;
  joinedAt: string;
  activatedAt: string;
  trainingCompleted: boolean;
  trainingNotes: string;
  journeyStage?: PartnerJourneyStage;
  registrationValidated?: boolean;
  integrationCompleted?: boolean;
  preparationCompleted?: boolean;
  createdAt: string;
}

export interface IntelligenceRecommendation {
  id: string;
  workspaceId: string;
  recType: string;
  contextType: 'contact' | 'task';
  contextId: string;
  title: string;
  reason: string;
  supportingData: Record<string, unknown>;
  suggestedAction: string;
  priority: 'alta' | 'media' | 'baixa';
  status: 'pendente' | 'aplicada' | 'ignorada';
  outcome?: 'positivo' | 'neutro' | 'negativo' | null;
  outcomeNotes?: string;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface Script {
  id: string;
  workspaceId: string;
  title: string;
  category: string;
  objective: string;
  channel: string;
  usageContext: string;
  message: string;
  argumentsList: string[];
  recommendedNextStep: string;
  version: number;
  usageCount: number;
  successCount: number;
  archived: boolean;
  createdAt: string;
}

export interface Objection {
  id: string;
  workspaceId: string;
  category: string;
  description: string;
  possibleReason: string;
  diagnosticQuestions: string[];
  recommendedResponse: string;
  argumentsList: string[];
  nextStep: string;
  productId?: string | null;
  stageName: string;
  usageCount: number;
  successCount: number;
  createdAt: string;
}

export interface CommunicationLog {
  id: string;
  workspaceId: string;
  contactId?: string | null;
  relationshipId?: string | null;
  referralId?: string | null;
  scriptId?: string | null;
  channel: string;
  direction: 'saida' | 'entrada';
  subject: string;
  summary: string;
  approach?: string;
  responseAt?: string | null;
  nextSteps?: string;
  memberId?: string | null;
  dailyReportId?: string | null;
  outcome: 'positivo' | 'neutro' | 'sem_resposta' | 'negativo';
  occurredAt: string;
}

export interface PartnerDailyReport {
  id: string;
  workspaceId: string;
  memberId: string;
  workDate: string;
  status: 'submetido' | 'aprovado' | 'devolvido';
  submittedAt: string;
  reviewedAt?: string | null;
  reviewedByMemberId?: string | null;
  reviewNote?: string;
}

export interface AttendanceSchedule {
  startTime: string;
  lunchStartTime: string;
  lunchEndTime: string;
  endTime: string;
  workDays: number[];
}

export interface AttendanceShift extends AttendanceSchedule {
  id: string;
  name: string;
}

export interface AttendanceRecord {
  id: string;
  workspaceId: string;
  memberId: string;
  workDate: string;
  startedAt: string;
  lunchStartedAt?: string | null;
  lunchEndedAt?: string | null;
  endedAt?: string | null;
  createdAt: string;
}

export interface Product {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  category: string;
  businessArea: string;
  itemType: 'produto' | 'servico';
  description: string;
  price: number;
  cost: number;
  currency: string;
  status: 'activo' | 'inactivo';
  commercialConditions: string;
  createdAt: string;
}

export type TaskType =
  | 'chamada'
  | 'reuniao'
  | 'seguimento'
  | 'envio_proposta'
  | 'contacto'
  | 'recrutamento_parceiro'
  | 'acompanhamento_parceiro'
  | 'formacao'
  | 'indicacao'
  | 'outra';

export interface Task {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  taskType: TaskType;
  dueDate: string;
  dueTime: string;
  priority: 'baixa' | 'media' | 'alta' | 'urgente';
  status: 'pendente' | 'em_andamento' | 'concluida' | 'cancelada' | 'atrasada';
  ownerMemberId?: string | null;
  contactId?: string | null;
  relationshipId?: string | null;
  referralId?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface SaleItem {
  id: string;
  productId?: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Sale {
  id: string;
  workspaceId: string;
  saleNumber: string;
  contactId: string;
  referredByContactId?: string | null;
  grossAmount: number;
  discountAmount: number;
  finalAmount: number;
  paidAmount: number;
  currency: string;
  saleDate: string;
  ownerMemberId?: string | null;
  status: 'pendente' | 'parcial' | 'pago' | 'cancelada';
  notes: string;
  items: SaleItem[];
  createdAt: string;
}

export interface Payment {
  id: string;
  workspaceId: string;
  saleId: string;
  amount: number;
  paymentDate: string;
  method: 'transferencia' | 'dinheiro' | 'multicaixa' | 'cartao' | 'outro';
  reference: string;
  notes: string;
  createdAt: string;
}

export interface CommissionPayment {
  id: string;
  workspaceId: string;
  partnerContactId: string;
  saleId?: string | null;
  amount: number;
  paymentDate: string;
  method: 'transferencia' | 'dinheiro' | 'multicaixa' | 'cartao' | 'outro';
  reference: string;
  notes: string;
  paidByMemberId?: string | null;
  createdAt: string;
}

export type CommissionWithdrawalStatus = 'pendente' | 'validada' | 'paga' | 'cancelada';
export type CommissionPayoutMethod = 'transferencia' | 'multicaixa_express';

/**
 * Requisição de saque de comissão de um parceiro. Ciclo em 3 fases:
 * 1) pendente — requisição simples, aguarda pagamento;
 * 2) validada — dados de identificação/recebimento (secções A–D) completos
 *    (obrigatórios antes do primeiro pagamento); preencher NÃO paga o saque;
 * 3) paga — pagamento efectivamente feito e confirmado com comprovativo
 *    (gera um CommissionPayment no livro-caixa). Ou cancelada.
 */
export interface CommissionWithdrawal {
  id: string;
  workspaceId: string;
  partnerContactId: string;
  amount: number;
  availableBalanceAtRequest: number;
  status: CommissionWithdrawalStatus;
  isFirstWithdrawal: boolean;
  requestDate: string;
  requestedByMemberId?: string | null;
  // A. Identificação pessoal (snapshot)
  fullNameIdentity: string;
  birthDate: string;
  biNumber: string;
  biIssueDate: string;
  biExpiryDate: string;
  province: string;
  municipality: string;
  address: string;
  // B. Contactos (snapshot)
  phone: string;
  whatsapp: string;
  email: string;
  // C. Recebimento (snapshot)
  payoutMethod: CommissionPayoutMethod;
  accountHolder: string;
  bankName: string;
  accountNumber: string;
  iban: string;
  multicaixaPhone: string;
  // Fotografia do parceiro (opcional, recolhida na fase de dados)
  partnerPhotoName: string;
  partnerPhotoPath: string;
  partnerPhotoDataUrl: string;
  // D. Confirmação e autorização
  biDocumentName: string;
  biDocumentDataUrl: string;
  biDocumentPath: string;
  truthConfirmed: boolean;
  termsAccepted: boolean;
  // Confirmação do pagamento
  paymentDate: string;
  paymentReference: string;
  paymentMethod: CommissionPayment['method'];
  paymentProofName: string;
  paymentProofDataUrl: string;
  paymentProofPath: string;
  associatedSaleIds: string[];
  confirmedByMemberId?: string | null;
  confirmedAt: string;
  commissionPaymentId?: string | null;
  notes: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  workspaceId: string;
  title: string;
  message: string;
  category: string;
  linkModule: string;
  linkRecordId: string;
  isRead: boolean;
  createdAt: string;
  recipientUserId?: string | null;
  dedupeKey?: string | null;
}

export const NOTIFICATION_CATEGORIES = [
  'inteligencia',
  'venda',
  'alerta',
  'pagamento',
  'tarefa',
  'seguimento',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export interface NotificationPreference {
  category: NotificationCategory;
  pushEnabled: boolean;
}

export interface NotificationSettings {
  preferences: NotificationPreference[];
  hasPushSubscription: boolean;
  hasThisBrowserSubscription?: boolean;
  vapidPublicKey: string | null;
}

export interface AuditLog {
  id: string;
  workspaceId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export type ReferralStageStatus =
  | 'indicado'
  | 'oportunidade'
  | 'em_negociacao'
  | 'concretizada'
  | 'perdida';

export interface Referral {
  id: string;
  workspaceId: string;
  partnerContactId: string;
  clientContactId: string;
  saleId?: string | null;
  ownerMemberId?: string | null;
  referralDate: string;
  stageStatus: ReferralStageStatus;
  notes: string;
  createdAt: string;
}

export type GoalMetricKey =
  | 'novos_parceiros_inscritos'
  | 'parceiros_activados'
  | 'parceiros_produtivos'
  | 'clientes_indicados'
  | 'vendas_concretizadas'
  | 'volume_vendas'
  | 'taxa_conversao';

export type GoalScope = 'individual' | 'equipa' | 'rede' | 'global';

export interface Goal {
  id: string;
  workspaceId: string;
  title: string;
  metricKey: GoalMetricKey;
  scope: GoalScope;
  ownerMemberId?: string | null;
  partnerContactId?: string | null;
  teamName: string;
  targetValue: number;
  periodStart: string;
  periodEnd: string;
  status: 'activa' | 'concluida' | 'pausada';
  notes: string;
  createdAt: string;
}

export interface CRMDataset {
  workspace: Workspace;
  currentMember: WorkspaceMember;
  members: WorkspaceMember[];
  contacts: Contact[];
  contactRelationships: ContactRelationship[];
  recommendations: IntelligenceRecommendation[];
  referrals: Referral[];
  goals: Goal[];
  scripts: Script[];
  objections: Objection[];
  communicationLogs: CommunicationLog[];
  partnerDailyReports: PartnerDailyReport[];
  attendanceRecords: AttendanceRecord[];
  products: Product[];
  tasks: Task[];
  sales: Sale[];
  payments: Payment[];
  commissionPayments: CommissionPayment[];
  commissionWithdrawals: CommissionWithdrawal[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
}

export const APP_MODULE_IDS = [
  'dashboard', 'contacts', 'partners', 'intelligence', 'market_analysis',
  'recommendations', 'sales', 'goals', 'scripts', 'objections', 'interactions',
  'tasks', 'calendar', 'products', 'reports', 'users', 'settings', 'attendance',
  'team', 'help',
] as const;

export type AppModuleId = (typeof APP_MODULE_IDS)[number];

export function getModuleFromPathname(pathname: string): AppModuleId | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/') return 'dashboard';
  const module = normalized.slice(1);
  return APP_MODULE_IDS.find((item) => item === module) ?? null;
}
