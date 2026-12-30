import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { and, countRows, db, desc, eq } from './src/db/index.ts';
import {
  commissionPayments,
  commissionWithdrawals,
  withdrawalKycLinks,
  communicationLogs,
  partnerDailyReports,
  attendanceRecords,
  contactRelationships,
  contacts,
  goals,
  intelligenceRecommendations,
  notifications,
  notificationPreferences,
  notificationPushSubscriptions,
  objections,
  payments,
  products,
  referrals,
  saleItems,
  sales,
  scripts,
  tasks,
  workspaceMembers,
  workspaces,
} from './src/db/schema.ts';
import {
  assertMemberPermission,
  getOrCreateUserAndWorkspace,
  loadFullWorkspaceDataset,
  recordAuditLog,
  recordNotification,
} from './src/services/db/crmRepository.ts';
import { generateRecommendations } from './src/modules/intelligence/engine.ts';
import { getPartnerAvailableBalance, getPartnerReferralValidationError, getWithdrawalRequestValidationError, isPartner, isPartnerJourneyStage, isPartnerReadyForActivation } from './src/modules/partners/rules.ts';
import { computeWithdrawalKycLinkExpiry, generateWithdrawalKycToken, hashWithdrawalKycToken, isWithdrawalKycLinkUsable } from './src/modules/partners/kycLink.ts';
import { AUTO_CONTACTED_PARTNER_SUBJECT, AUTO_CONTACTED_PARTNER_CHANNEL, buildPartnerApproachMessage } from './src/modules/partners/partnerContact.ts';
import { NOTIFICATION_CATEGORIES, type ContactRelationship, type NotificationCategory, type PermissionKey, type RoleType, type WorkspaceMember } from './src/types/crm.ts';
import { getVapidPublicKey } from './src/services/notifications/pushDelivery.ts';
import { startNotificationWorker } from './src/services/notifications/reminderWorker.ts';
import { getAppVersion } from './src/services/appVersion.ts';
import { isMemberStatus, isPermissionKey, isRoleType, wouldRemoveLastActiveAdministrator } from './src/lib/rbac.ts';
import { DEFAULT_IMPORT_LIMIT, findExistingContact, previewImportRows, type ImportRow } from './src/lib/contactImport.ts';
import { scopeDatasetForMember } from './src/services/db/datasetAccess.ts';

interface ScopedRequest extends AuthRequest {
  ctx?: {
    userId: string;
    workspaceId: string;
    member: WorkspaceMember;
  };
}

const app = express();
app.use(express.json({ limit: '4mb' }));
const intelligenceRefreshesInProgress = new Set<string>();

const resolveWorkspaceContext = async (
  req: ScopedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!(process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL']) || !process.env['SUPABASE_SERVICE_ROLE_KEY']) {
    res.status(503).json({
      error: 'Supabase não está configurado. Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env do servidor.',
      code: 'DATABASE_NOT_CONFIGURED',
    });
    return;
  }

  try {
    if (!req.user) {
      res.status(401).json({ error: 'Sessão não autenticada.' });
      return;
    }
    const ctx = await getOrCreateUserAndWorkspace({
      uid: req.user.id,
      email: req.user.email ?? `${req.user.id}@sci.local`,
      fullName:
        (req.user.user_metadata?.['full_name'] as string | undefined) ??
        (req.user.user_metadata?.['name'] as string | undefined) ??
        req.user.email ??
        'Utilizador',
      avatarUrl: (req.user.user_metadata?.['avatar_url'] as string | undefined) ?? null,
    });
    if (ctx.member.status === 'inativo') {
      res.status(403).json({ error: 'Acesso desactivado neste workspace.' });
      return;
    }
    req.ctx = ctx;
    next();
  } catch (error) {
    console.error('Erro ao resolver contexto do workspace:', error);
    res.status(500).json({ error: 'Não foi possível carregar o workspace.' });
  }
};

function handleRouteError(res: Response, error: unknown, fallbackMessage: string): void {
  console.error(fallbackMessage, error);
  const statusCode =
    error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
      ? error.statusCode
      : 500;
  const message =
    statusCode === 403 || statusCode === 400
      ? error instanceof Error
        ? error.message
        : fallbackMessage
      : fallbackMessage;
  res.status(statusCode).json({ error: message });
}

function dateInTimezone(value: string | Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

// Health check
app.get('/api/health', (_req, res) => {
  const authUrl = process.env['VITE_SUPABASE_URL'] || process.env['SUPABASE_URL'];
  let projectRef: string | null = null;
  try {
    projectRef = authUrl ? new URL(authUrl).hostname.split('.')[0] : null;
  } catch {
    // A health endpoint continues to respond even when configuration is malformed.
  }
  res.json({
    ok: true,
    ...(process.env['NODE_ENV'] !== 'production'
      ? {
          authConfigured: Boolean(authUrl && (process.env['VITE_SUPABASE_ANON_KEY'] || process.env['SUPABASE_ANON_KEY'])),
          authProjectRef: projectRef,
          databaseConfigured: Boolean((process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL']) && process.env['SUPABASE_SERVICE_ROLE_KEY']),
        }
      : {}),
  });
});

// Versão do código actual: o cliente compara com a versão com que a página foi carregada
// para detectar alterações e perguntar antes de actualizar.
app.get('/api/version', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ version: getAppVersion(), serverTime: Date.now() });
});

// Compatibilidade com navegadores que ainda solicitam o favicon padrão.
app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

// Todas as rotas comerciais exigem autenticação + contexto do workspace
app.use('/api/crm', requireAuth, resolveWorkspaceContext);

app.get('/api/crm/bootstrap', async (req: ScopedRequest, res: Response) => {
  try {
    const dataset = scopeDatasetForMember(
      await loadFullWorkspaceDataset(req.ctx!.workspaceId, req.ctx!.member, req.user!.id),
      req.ctx!.member
    );
    const recipientFilter = and(eq(notifications.workspaceId, req.ctx!.workspaceId), eq(notifications.recipientUserId, req.user!.id));
    const unreadCount = await countRows(notifications, and(
      eq(notifications.workspaceId, req.ctx!.workspaceId),
      eq(notifications.recipientUserId, req.user!.id),
      eq(notifications.isRead, false),
    ));
    const totalCount = await countRows(notifications, recipientFilter);
    res.json({ ...dataset, notificationUnreadCount: unreadCount, notificationHasMore: totalCount > dataset.notifications.length });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao carregar dados do CRM.');
  }
});

// Workspace & Settings
app.put('/api/crm/workspace', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'settings.manage');
    const body = req.body ?? {};
    let timezone = 'Africa/Luanda';
    if (typeof body.timezone === 'string' && body.timezone.trim()) {
      try {
        new Intl.DateTimeFormat('en', { timeZone: body.timezone }).format(new Date());
        timezone = body.timezone;
      } catch {
        res.status(400).json({ error: 'Fuso horário inválido.' });
        return;
      }
    }
    const [updated] = await db
      .update(workspaces)
      .set({
        name: String(body.name || 'Meu Negócio Comercial').trim(),
        sector: String(body.sector || '').trim(),
        description: String(body.description || ''),
        location: String(body.location || ''),
        currency: String(body.currency || 'AOA'),
        timezone,
        phone: String(body.phone || ''),
        email: String(body.email || ''),
        website: String(body.website || ''),
        businessAreas: Array.isArray(body.businessAreas) ? body.businessAreas : [],
        targetAudienceConfig: body.targetAudienceConfig ?? { sectors: [], companySizes: [], decisionRoles: [] },
        strategyConfig: body.strategyConfig ?? { channels: [], qualificationNotes: '', stagnationDays: 7 },
        updatedAt: new Date(),
      })
      .where(eq(workspaces.id, req.ctx!.workspaceId))
      .returning();

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: 'Actualizou configurações do negócio',
      entityType: 'workspace',
      entityId: req.ctx!.workspaceId,
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar configurações.');
  }
});

// Perfil pessoal: o utilizador só pode alterar o próprio nome no workspace.
app.put('/api/crm/profile', async (req: ScopedRequest, res: Response) => {
  try {
    const fullName = String(req.body?.fullName || '').trim();
    const teamName = String(req.body?.teamName || '').trim();
    if (!fullName || fullName.length > 120) {
      res.status(400).json({ error: 'Informe um nome entre 1 e 120 caracteres.' });
      return;
    }

    const [updated] = await db
      .update(workspaceMembers)
      .set({ fullName })
      .where(and(
        eq(workspaceMembers.id, req.ctx!.member.id),
        eq(workspaceMembers.workspaceId, req.ctx!.workspaceId)
      ))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'O perfil deste workspace não foi encontrado.' });
      return;
    }

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: 'Actualizou o próprio perfil',
      entityType: 'member',
      entityId: updated.id,
    });
    res.json({ id: updated.id, fullName: updated.fullName });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar o perfil.');
  }
});

// Utilizadores e Permissões
app.post('/api/crm/members', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'users.manage');
    const noAccess = req.body?.noAccess === true;
    const email = String(req.body?.invitedEmail || '').trim().toLowerCase();
    const fullName = String(req.body?.fullName || '').trim();
    const teamName = String(req.body?.teamName || '').trim();
    const position = String(req.body?.position || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const shiftId = req.body?.shiftId ? String(req.body.shiftId).slice(0, 80) : null;
    const roleValue = req.body?.role ?? 'vendedor';
    const customPermissionsValue = req.body?.customPermissions ?? [];
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if ((!noAccess && (!email || !emailValid)) || (noAccess && email && !emailValid) || !fullName || fullName.length > 200 || teamName.length > 160 || position.length > 120 || phone.length > 40) {
      res.status(400).json({ error: 'Nome e email são obrigatórios.' });
      return;
    }
    if (noAccess && email) {
      res.status(400).json({ error: 'Remova o email para registar um membro sem acesso ao sistema.' });
      return;
    }
    if (!isRoleType(roleValue)) {
      res.status(400).json({ error: 'Perfil de acesso inválido.' });
      return;
    }
    if (!Array.isArray(customPermissionsValue) || customPermissionsValue.some((permission) => !isPermissionKey(permission))) {
      res.status(400).json({ error: 'A lista de permissões contém valores inválidos.' });
      return;
    }
    const supervisorMemberId = req.body?.supervisorMemberId ? String(req.body.supervisorMemberId) : null;
    if (supervisorMemberId) {
      const [supervisor] = await db.select({ id: workspaceMembers.id }).from(workspaceMembers).where(and(
        eq(workspaceMembers.id, supervisorMemberId),
        eq(workspaceMembers.workspaceId, req.ctx!.workspaceId),
        eq(workspaceMembers.status, 'ativo')
      )).limit(1);
      if (!supervisor) {
        res.status(400).json({ error: 'O supervisor deve ser um colaborador ativo desta workspace.' });
        return;
      }
    }
    const [created] = await db
      .insert(workspaceMembers)
      .values({
        workspaceId: req.ctx!.workspaceId,
        invitedEmail: noAccess ? 'sem-acesso' : email,
        fullName,
        role: roleValue,
        teamName,
        position,
        phone,
        shiftId,
        supervisorMemberId,
        customPermissions: customPermissionsValue,
        status: noAccess ? 'ativo' : 'convidado',
      })
      .returning();

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Convidou colaborador ${fullName} (${roleValue})`,
      entityType: 'member',
      entityId: created.id,
    });
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao convidar utilizador.');
  }
});

app.put('/api/crm/members/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'users.manage');
    const memberId = String(req.params.id);
    const body = req.body ?? {};
    if (body.role !== undefined && !isRoleType(body.role)) {
      res.status(400).json({ error: 'Perfil de acesso inválido.' });
      return;
    }
    if (body.status !== undefined && !isMemberStatus(body.status)) {
      res.status(400).json({ error: 'Estado de utilizador inválido.' });
      return;
    }
    if (body.customPermissions !== undefined &&
      (!Array.isArray(body.customPermissions) || body.customPermissions.some((permission: unknown) => !isPermissionKey(permission)))) {
      res.status(400).json({ error: 'A lista de permissões contém valores inválidos.' });
      return;
    }
    if (body.supervisorMemberId) {
      const [supervisor] = await db.select({ id: workspaceMembers.id }).from(workspaceMembers).where(and(
        eq(workspaceMembers.id, String(body.supervisorMemberId)),
        eq(workspaceMembers.workspaceId, req.ctx!.workspaceId),
        eq(workspaceMembers.status, 'ativo')
      )).limit(1);
      if (!supervisor) {
        res.status(400).json({ error: 'O supervisor deve ser um colaborador ativo desta workspace.' });
        return;
      }
    }
    const [targetMember] = await db.select().from(workspaceMembers).where(and(
      eq(workspaceMembers.id, memberId),
      eq(workspaceMembers.workspaceId, req.ctx!.workspaceId)
    )).limit(1);
    if (!targetMember) {
      res.status(404).json({ error: 'Colaborador não encontrado.' });
      return;
    }
    if (body.supervisorMemberId && String(body.supervisorMemberId) === memberId) {
      res.status(400).json({ error: 'Um colaborador não pode ser o próprio supervisor.' });
      return;
    }
    if (body.invitedEmail !== undefined) {
      const nextEmail = String(body.invitedEmail || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        res.status(400).json({ error: 'Email de acesso inválido.' });
        return;
      }
      const [emailConflict] = await db.select({ id: workspaceMembers.id }).from(workspaceMembers).where(and(
        eq(workspaceMembers.invitedEmail, nextEmail),
        eq(workspaceMembers.workspaceId, req.ctx!.workspaceId)
      )).limit(1);
      if (emailConflict && emailConflict.id !== memberId) {
        res.status(409).json({ error: 'Já existe um colaborador com este email nesta workspace.' });
        return;
      }
      body.invitedEmail = nextEmail;
    }
    if (body.position !== undefined && String(body.position).length > 120) {
      res.status(400).json({ error: 'O cargo é demasiado longo.' });
      return;
    }
    if (body.phone !== undefined && String(body.phone).length > 40) {
      res.status(400).json({ error: 'O telefone é demasiado longo.' });
      return;
    }
    if (body.shiftId !== undefined && body.shiftId !== null && String(body.shiftId).length > 80) {
      res.status(400).json({ error: 'O turno indicado é inválido.' });
      return;
    }
    if (body.fullName !== undefined && (!String(body.fullName).trim() || String(body.fullName).length > 200)) {
      res.status(400).json({ error: 'Nome de colaborador inválido.' });
      return;
    }
    const nextRole = body.role ?? targetMember.role;
    const nextStatus = body.status ?? targetMember.status;
    if (targetMember.role === 'administrador' && targetMember.status === 'ativo' &&
      (nextRole !== 'administrador' || nextStatus !== 'ativo')) {
      const activeAdmins = await db.select({ id: workspaceMembers.id }).from(workspaceMembers).where(and(
        eq(workspaceMembers.workspaceId, req.ctx!.workspaceId),
        eq(workspaceMembers.role, 'administrador'),
        eq(workspaceMembers.status, 'ativo')
      ));
      if (wouldRemoveLastActiveAdministrator({
        activeAdministratorCount: activeAdmins.length,
        targetIsActiveAdministrator: true,
        nextRole,
        nextStatus,
      })) {
        res.status(409).json({ error: 'A workspace precisa manter pelo menos um administrador ativo.' });
        return;
      }
    }
    const [updated] = await db
      .update(workspaceMembers)
      .set({
        role: body.role,
        fullName: body.fullName !== undefined ? String(body.fullName).trim() : undefined,
        invitedEmail: body.invitedEmail,
        teamName: body.teamName !== undefined ? String(body.teamName).slice(0, 160) : undefined,
        position: body.position !== undefined ? String(body.position).trim().slice(0, 120) : undefined,
        phone: body.phone !== undefined ? String(body.phone).trim().slice(0, 40) : undefined,
        shiftId: body.shiftId !== undefined ? (body.shiftId ? String(body.shiftId).slice(0, 80) : null) : undefined,
        supervisorMemberId:
          body.supervisorMemberId !== undefined
            ? body.supervisorMemberId
              ? String(body.supervisorMemberId)
              : null
            : undefined,
        customPermissions: Array.isArray(body.customPermissions)
          ? (body.customPermissions as PermissionKey[])
          : undefined,
        status: body.status,
      })
      .where(and(eq(workspaceMembers.id, memberId), eq(workspaceMembers.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Colaborador não encontrado.' });
      return;
    }
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Actualizou permissões/estado de ${updated.fullName} (${updated.role} · ${updated.status})`,
      entityType: 'member',
      entityId: updated.id,
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar permissões.');
  }
});

// Contactos
app.post('/api/crm/contacts', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.create');
    const fullName = String(req.body?.fullName || '').trim();
    if (!fullName) {
      res.status(400).json({ error: 'O nome completo do contacto é obrigatório.' });
      return;
    }
    const duplicate = findExistingContact(req.body ?? {}, await db.select().from(contacts).where(eq(contacts.workspaceId, req.ctx!.workspaceId)));
    if (duplicate) {
      res.status(409).json({ error: `Já existe um contacto com estes dados: ${duplicate.fullName}.` });
      return;
    }
    const [contact] = await db
      .insert(contacts)
      .values({
        workspaceId: req.ctx!.workspaceId,
        fullName,
        phone: String(req.body?.phone || ''),
        whatsapp: String(req.body?.whatsapp || ''),
        email: String(req.body?.email || ''),
        address: String(req.body?.address || ''),
        province: String(req.body?.province || ''),
        municipality: String(req.body?.municipality || ''),
        country: String(req.body?.country || 'Angola'),
        profession: String(req.body?.profession || ''),
        jobTitle: String(req.body?.jobTitle || ''),
        sector: String(req.body?.sector || ''),
        source: String(req.body?.source || ''),
        interests: Array.isArray(req.body?.interests) ? req.body.interests : [],
        notes: String(req.body?.notes || ''),
        nextAction: String(req.body?.nextAction || ''),
        tags: Array.isArray(req.body?.tags) ? req.body.tags : [],
        ownerMemberId: req.body?.ownerMemberId ? String(req.body.ownerMemberId) : req.ctx!.member.id,
      })
      .returning();

    const relationshipType = String(req.body?.relationshipType || '');
    const todayStr = new Date().toISOString().slice(0, 10);
    const defaultRelationshipStatus = relationshipType === 'parceiro'
      ? 'registado'
      : relationshipType === 'potencial_parceiro'
        ? 'em_formacao'
        : 'activo';
    const [relationship] = relationshipType
      ? await db.insert(contactRelationships).values({
          workspaceId: req.ctx!.workspaceId,
          contactId: contact.id,
          companyId: req.body?.companyId ? String(req.body.companyId) : null,
          relationshipType,
          status: String(req.body?.relationshipStatus || defaultRelationshipStatus),
          source: String(req.body?.source || ''),
          ownerMemberId: req.body?.ownerMemberId ? String(req.body.ownerMemberId) : req.ctx!.member.id,
          nextAction: String(req.body?.nextAction || ''),
          notes: String(req.body?.notes || ''),
          joinedAt: todayStr,
          activatedAt: relationshipType === 'parceiro' && req.body?.relationshipStatus === 'activo' ? todayStr : '',
          trainingCompleted: Boolean(req.body?.trainingCompleted),
          trainingNotes: '',
          journeyStage: 'cadastrar',
          registrationValidated: false,
          integrationCompleted: false,
          preparationCompleted: false,
        }).returning()
      : [];
    const created = { contact, relationship: relationship ?? null };

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Criou contacto ${fullName}`,
      entityType: 'contact',
      entityId: created.contact.id,
    });
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao criar contacto.');
  }
});

const IMPORT_RELATIONSHIP_ALIASES: Record<string, string> = {
  parceiro: 'parceiro', parceiros: 'parceiro', parceiro_comercial: 'parceiro', partner: 'parceiro', partners: 'parceiro',
  potencial_parceiro: 'potencial_parceiro', potenciais_parceiros: 'potencial_parceiro', candidato: 'potencial_parceiro', candidato_a_parceiro: 'potencial_parceiro',
  potencial_cliente: 'potencial_cliente', potenciais_clientes: 'potencial_cliente', prospecto: 'potencial_cliente',
  cliente: 'cliente', clientes: 'cliente', fornecedor: 'fornecedor', fornecedores: 'fornecedor',
};

function normalizeImportedRelationshipType(raw: unknown): string {
  const value = String(raw || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s-]+/g, '_').slice(0, 60);
  return IMPORT_RELATIONSHIP_ALIASES[value] ?? value;
}

function validImportedJoinedAt(raw: unknown, todayStr: string): string {
  const value = String(raw || '').trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayStr;
}

/** Limite de contactos novos por importação definido em Definições > Espaço de trabalho. */
function resolveImportLimit(workspace?: { strategyConfig?: { contactsImportLimit?: unknown } } | null): number {
  const configured = Number(workspace?.strategyConfig?.contactsImportLimit);
  return Number.isFinite(configured) && configured > 0 ? Math.floor(configured) : DEFAULT_IMPORT_LIMIT;
}

app.post('/api/crm/contacts/import', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.create');
    const items: ImportRow[] = Array.isArray(req.body?.contacts) ? req.body.contacts : [];
    if (items.length === 0) {
      res.status(400).json({ error: 'Nenhum contacto válido para importar.' });
      return;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const [existing, existingRelationships, workspaceRows] = await Promise.all([
      db.select().from(contacts).where(eq(contacts.workspaceId, req.ctx!.workspaceId)),
      db.select().from(contactRelationships).where(eq(contactRelationships.workspaceId, req.ctx!.workspaceId)),
      db.select().from(workspaces).where(eq(workspaces.id, req.ctx!.workspaceId)).limit(1),
    ]);
    const importLimit = resolveImportLimit(workspaceRows[0] as { strategyConfig?: { contactsImportLimit?: unknown } } | undefined);
    // Pré-classificação da lista: novos, já cadastrados, repetidos e fora do limite.
    const preview = previewImportRows(items, existing, importLimit);
    const newItems = preview.fresh;
    const registeredContacts = preview.registered
      .filter(({ contact }) => Boolean(contact.id))
      .map(({ contact }) => ({ id: String(contact.id), fullName: String(contact.fullName || '') }));
    // Relacionamentos de contactos já existentes (reimportação como parceiro não duplica o contacto).
    const pendingRelationships: Array<{ contactId: string; relationshipType: string; joinedAt: string; source: string }> = [];
    const hasRelationship = (contactId: string, relationshipType: string) =>
      existingRelationships.some((r) => r.contactId === contactId && r.relationshipType === relationshipType) ||
      pendingRelationships.some((r) => r.contactId === contactId && r.relationshipType === relationshipType);

    for (const { row, contact } of preview.registered) {
      const relationshipType = normalizeImportedRelationshipType(row.relationshipType);
      if (relationshipType && contact.id && !hasRelationship(contact.id, relationshipType)) {
        pendingRelationships.push({ contactId: contact.id, relationshipType, joinedAt: validImportedJoinedAt(row.joinedAt, todayStr), source: String(row.source || 'Importação CSV') });
      }
    }
    // Uma linha repetida no ficheiro pode trazer o relacionamento que faltava na primeira ocorrência.
    for (const row of preview.repeated) {
      const relationshipType = normalizeImportedRelationshipType(row.relationshipType);
      if (!relationshipType) continue;
      const target = preview.fresh.find((candidate) => findExistingContact(row, [candidate]) !== null);
      if (target && !normalizeImportedRelationshipType(target.relationshipType)) {
        target.relationshipType = relationshipType;
        if (!target.joinedAt) target.joinedAt = row.joinedAt;
      }
    }

    if (!newItems.length && !pendingRelationships.length) {
      res.status(409).json({ error: 'Todos os contactos da importação já existem neste espaço de trabalho.' });
      return;
    }

    const inserted = newItems.length
      ? await db.insert(contacts).values(
          newItems.map((item) => ({
            workspaceId: req.ctx!.workspaceId,
            fullName: String(item.fullName || 'Sem Nome').trim(),
            email: String(item.email || ''),
            phone: String(item.phone || ''),
            whatsapp: String(item.whatsapp || ''),
            jobTitle: String(item.jobTitle || ''),
            sector: String(item.sector || ''),
            province: String(item.province || ''),
            source: String(item.source || 'Importação CSV'),
            ownerMemberId: req.ctx!.member.id,
          }))
        ).returning()
      : [];

    const relationshipsToCreate = [...pendingRelationships];
    inserted.forEach((contact, index) => {
      const item = newItems[index];
      const relationshipType = normalizeImportedRelationshipType(item.relationshipType);
      if (relationshipType) {
        relationshipsToCreate.push({ contactId: contact.id, relationshipType, joinedAt: validImportedJoinedAt(item.joinedAt, todayStr), source: String(item.source || 'Importação CSV') });
      }
    });

    const createdRelationships = relationshipsToCreate.length
      ? await db.insert(contactRelationships).values(
          relationshipsToCreate.map((rel) => ({
            workspaceId: req.ctx!.workspaceId,
            contactId: rel.contactId,
            companyId: null,
            relationshipType: rel.relationshipType,
            status: rel.relationshipType === 'parceiro' ? 'registado' : rel.relationshipType === 'potencial_parceiro' ? 'em_formacao' : 'activo',
            source: rel.source,
            ownerMemberId: req.ctx!.member.id,
            nextAction: '',
            notes: '',
            joinedAt: rel.joinedAt,
            activatedAt: '',
            trainingCompleted: false,
            trainingNotes: '',
            journeyStage: 'cadastrar',
            registrationValidated: false,
            integrationCompleted: false,
            preparationCompleted: false,
          }))
        ).returning()
      : [];

    res.status(201).json({
      count: inserted.length,
      contacts: inserted,
      relationshipsCreated: createdRelationships.length,
      registeredCount: preview.registered.length,
      repeatedCount: preview.repeated.length,
      overLimitCount: preview.overLimit,
      importLimit: preview.limit,
      registeredContacts,
    });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao importar contactos.');
  }
});

app.put('/api/crm/contacts/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const [updated] = await db
      .update(contacts)
      .set({
        fullName: req.body?.fullName,
        phone: req.body?.phone,
        whatsapp: req.body?.whatsapp,
        email: req.body?.email,
        address: req.body?.address,
        province: req.body?.province,
        municipality: req.body?.municipality,
        country: req.body?.country,
        profession: req.body?.profession,
        jobTitle: req.body?.jobTitle,
        sector: req.body?.sector,
        source: req.body?.source,
        interests: Array.isArray(req.body?.interests) ? req.body.interests : undefined,
        notes: req.body?.notes,
        nextAction: req.body?.nextAction !== undefined ? String(req.body.nextAction) : undefined,
        tags: Array.isArray(req.body?.tags) ? req.body.tags : undefined,
        ownerMemberId: req.body?.ownerMemberId !== undefined ? (req.body.ownerMemberId ? String(req.body.ownerMemberId) : null) : undefined,
        archived: typeof req.body?.archived === 'boolean' ? req.body.archived : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(contacts.id, String(req.params.id)), eq(contacts.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (updated && typeof req.body?.archived === 'boolean') {
      await recordAuditLog({
        workspaceId: req.ctx!.workspaceId,
        actorMemberId: req.ctx!.member.id,
        actorEmail: req.ctx!.member.invitedEmail,
        action: `${req.body.archived ? 'Arquivou' : 'Reativou'} contacto ${updated.fullName}`,
        entityType: 'contact',
        entityId: updated.id,
      });
    }
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar contacto.');
  }
});

app.delete('/api/crm/contacts/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.delete');
    const [deleted] = await db
      .delete(contacts)
      .where(and(eq(contacts.id, String(req.params.id)), eq(contacts.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Contacto não encontrado.' });
      return;
    }
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Eliminou contacto ${deleted.fullName}`,
      entityType: 'contact',
      entityId: deleted.id,
    });
    res.json({ ok: true, id: deleted.id });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao eliminar contacto.');
  }
});

// Relacionamentos Comerciais Unificados & Perfil de Parceiro
app.post('/api/crm/relationships', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const contactId = String(req.body?.contactId || '');
    const relationshipType = String(req.body?.relationshipType || 'cliente');
    if (!contactId) {
      res.status(400).json({ error: 'Contacto é obrigatório.' });
      return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const status = String(req.body?.status || (relationshipType === 'parceiro' ? 'registado' : 'activo'));
    const journeyStage = String(req.body?.journeyStage || 'cadastrar');
    if (!isPartnerJourneyStage(journeyStage)) {
      res.status(400).json({ error: 'Etapa de jornada inválida.' });
      return;
    }
    const registrationValidated = Boolean(req.body?.registrationValidated);
    const integrationCompleted = Boolean(req.body?.integrationCompleted);
    const preparationCompleted = Boolean(req.body?.preparationCompleted);
    const trainingCompleted = Boolean(req.body?.trainingCompleted);
    if (relationshipType === 'potencial_parceiro' && status === 'activo') {
      res.status(400).json({ error: 'Um candidato só pode ser activado depois de passar para o relacionamento de parceiro.' });
      return;
    }
    if (relationshipType === 'parceiro' && status === 'activo' && !isPartnerReadyForActivation({
      registrationValidated, integrationCompleted, preparationCompleted, trainingCompleted,
    })) {
      res.status(400).json({ error: 'Para activar o parceiro, conclua a validação do cadastro, integração, preparação e capacitação.' });
      return;
    }
    if (['primeira_venda', 'desenvolver', 'fidelizar'].includes(journeyStage) && (relationshipType !== 'parceiro' || status !== 'activo')) {
      res.status(400).json({ error: 'Esta etapa da jornada exige um parceiro activo.' });
      return;
    }
    const [created] = await db
      .insert(contactRelationships)
      .values({
        workspaceId: req.ctx!.workspaceId,
        contactId,
        companyId: req.body?.companyId ? String(req.body.companyId) : null,
        relationshipType,
        status,
        source: String(req.body?.source || ''),
        ownerMemberId: req.body?.ownerMemberId ? String(req.body.ownerMemberId) : req.ctx!.member.id,
        nextAction: String(req.body?.nextAction || ''),
        notes: String(req.body?.notes || ''),
        joinedAt: String(req.body?.joinedAt || todayStr),
        activatedAt: String(req.body?.activatedAt || (relationshipType === 'parceiro' && status === 'activo' ? todayStr : '')),
        trainingCompleted,
        trainingNotes: String(req.body?.trainingNotes || ''),
        journeyStage,
        registrationValidated,
        integrationCompleted,
        preparationCompleted,
      })
      .returning();

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Associou relacionamento "${relationshipType}" (${status}) ao contacto`,
      entityType: 'relationship',
      entityId: created.id,
    });

    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao associar relacionamento ao contacto.');
  }
});

app.put('/api/crm/relationships/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const relId = String(req.params.id);
    const [existing] = await db
      .select()
      .from(contactRelationships)
      .where(and(eq(contactRelationships.id, relId), eq(contactRelationships.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Relacionamento não encontrado.' });
      return;
    }

    if (req.body?.journeyStage && req.body.journeyStage !== existing.journeyStage) {
      await recordAuditLog({
        workspaceId: req.ctx!.workspaceId,
        actorMemberId: req.ctx!.member.id,
        actorEmail: req.ctx!.member.invitedEmail,
        action: `Avançou parceiro na jornada: ${existing.journeyStage || 'Etapa por validar'} → ${String(req.body.journeyStage)}`,
        entityType: 'relationship',
        entityId: relId,
      });
    }
    const nextType = req.body?.relationshipType ? String(req.body.relationshipType) : existing.relationshipType;
    const nextStatus = req.body?.status ? String(req.body.status) : existing.status;
    const nextRegistrationValidated = typeof req.body?.registrationValidated === 'boolean' ? req.body.registrationValidated : existing.registrationValidated;
    const nextIntegrationCompleted = typeof req.body?.integrationCompleted === 'boolean' ? req.body.integrationCompleted : existing.integrationCompleted;
    const nextPreparationCompleted = typeof req.body?.preparationCompleted === 'boolean' ? req.body.preparationCompleted : existing.preparationCompleted;
    const nextTrainingCompleted = typeof req.body?.trainingCompleted === 'boolean' ? req.body.trainingCompleted : existing.trainingCompleted;
    const isActivating = nextType === 'parceiro' && nextStatus === 'activo' && (existing.status !== 'activo' || existing.relationshipType !== 'parceiro');
    if (isActivating && !isPartnerReadyForActivation({
      registrationValidated: nextRegistrationValidated,
      integrationCompleted: nextIntegrationCompleted,
      preparationCompleted: nextPreparationCompleted,
      trainingCompleted: nextTrainingCompleted,
    })) {
      res.status(400).json({ error: 'Para activar o parceiro, conclua a validação do cadastro, integração, preparação e capacitação.' });
      return;
    }
    const nextJourneyStage = isActivating
      ? 'primeira_venda'
      : req.body?.journeyStage !== undefined
        ? String(req.body.journeyStage)
        : existing.journeyStage;
    if (!isPartnerJourneyStage(nextJourneyStage)) {
      res.status(400).json({ error: 'Etapa de jornada inválida.' });
      return;
    }
    if (['primeira_venda', 'desenvolver', 'fidelizar'].includes(nextJourneyStage) && (nextType !== 'parceiro' || nextStatus !== 'activo')) {
      res.status(400).json({ error: 'Esta etapa da jornada exige um parceiro activo.' });
      return;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const activatedAt =
      req.body?.activatedAt !== undefined
        ? String(req.body.activatedAt)
        : nextType === 'parceiro' && nextStatus === 'activo' && !existing.activatedAt
          ? todayStr
          : existing.activatedAt;

    await db
      .update(contactRelationships)
      .set({
        companyId: req.body?.companyId !== undefined ? (req.body.companyId ? String(req.body.companyId) : null) : existing.companyId,
        relationshipType: nextType,
        status: nextStatus,
        source: req.body?.source !== undefined ? String(req.body.source) : existing.source,
        ownerMemberId: req.body?.ownerMemberId !== undefined ? (req.body.ownerMemberId ? String(req.body.ownerMemberId) : null) : existing.ownerMemberId,
        nextAction: req.body?.nextAction !== undefined ? String(req.body.nextAction) : existing.nextAction,
        notes: req.body?.notes !== undefined ? String(req.body.notes) : existing.notes,
        joinedAt: req.body?.joinedAt !== undefined ? String(req.body.joinedAt) : existing.joinedAt,
        activatedAt,
        trainingCompleted: nextTrainingCompleted,
        trainingNotes: req.body?.trainingNotes !== undefined ? String(req.body.trainingNotes) : existing.trainingNotes,
        journeyStage: nextJourneyStage,
        registrationValidated: nextRegistrationValidated,
        integrationCompleted: nextIntegrationCompleted,
        preparationCompleted: nextPreparationCompleted,
        updatedAt: new Date(),
      })
      .where(and(eq(contactRelationships.id, relId), eq(contactRelationships.workspaceId, req.ctx!.workspaceId)));

    // Confirma pela leitura da linha persistida, sem depender da representação do PATCH.
    const [updated] = await db
      .select()
      .from(contactRelationships)
      .where(and(eq(contactRelationships.id, relId), eq(contactRelationships.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!updated) {
      res.status(404).json({ error: 'Relacionamento não encontrado após a actualização.' });
      return;
    }
    const mismatchedPersistedField = [
      ['relationshipType', nextType, updated.relationshipType],
      ['status', nextStatus, updated.status],
      ['journeyStage', nextJourneyStage, updated.journeyStage],
      ['registrationValidated', nextRegistrationValidated, updated.registrationValidated],
      ['integrationCompleted', nextIntegrationCompleted, updated.integrationCompleted],
      ['preparationCompleted', nextPreparationCompleted, updated.preparationCompleted],
      ['trainingCompleted', nextTrainingCompleted, updated.trainingCompleted],
    ].find(([, expected, actual]) => expected !== actual);
    if (mismatchedPersistedField) {
      const [field, expected, actual] = mismatchedPersistedField;
      res.status(409).json({
        error: `A base de dados não confirmou ${String(field)}. Esperado: ${String(expected)}; gravado: ${String(actual)}.`,
      });
      return;
    }

    let autoContactLog;
    const enteringContactedStatus =
      nextStatus === 'contactado' &&
      existing.status !== 'contactado' &&
      ['parceiro', 'potencial_parceiro'].includes(nextType);
    if (enteringContactedStatus) {
      const [contact] = await db
        .select()
        .from(contacts)
        .where(and(eq(contacts.id, existing.contactId), eq(contacts.workspaceId, req.ctx!.workspaceId)))
        .limit(1);
      if (contact) {
        const [createdLog] = await db.insert(communicationLogs).values({
          workspaceId: req.ctx!.workspaceId,
          contactId: contact.id,
          relationshipId: existing.id,
          channel: AUTO_CONTACTED_PARTNER_CHANNEL,
          direction: 'saida',
          subject: AUTO_CONTACTED_PARTNER_SUBJECT,
          summary: '',
          approach: buildPartnerApproachMessage({
            contactName: contact.fullName,
            memberName: req.ctx!.member.fullName,
          }),
          responseAt: null,
          nextSteps: 'Aguardar resposta do parceiro.',
          occurredAt: new Date(),
          outcome: 'sem_resposta',
          memberId: req.ctx!.member.id,
        }).returning();
        autoContactLog = createdLog;
      }
    }

    res.json(autoContactLog ? { ...updated, autoContactLog } : updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar relacionamento.');
  }
});

app.delete('/api/crm/relationships/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const relId = String(req.params.id);
    const [deleted] = await db
      .delete(contactRelationships)
      .where(and(eq(contactRelationships.id, relId), eq(contactRelationships.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Relacionamento não encontrado.' });
      return;
    }
    res.json({ ok: true, id: deleted.id });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao remover relacionamento.');
  }
});

// Inteligência Comercial: Executar motor nativo no backend e persistir recomendações/personas sugeridas
app.post('/api/crm/intelligence/refresh', async (req: ScopedRequest, res: Response) => {
  let lockedWorkspaceId: string | null = null;
  try {
    assertMemberPermission(req.ctx!.member, 'intelligence.manage');
    const workspaceId = req.ctx!.workspaceId;
    if (intelligenceRefreshesInProgress.has(workspaceId)) {
      res.status(409).json({ error: 'A análise desta workspace já está em execução.' });
      return;
    }
    intelligenceRefreshesInProgress.add(workspaceId);
    lockedWorkspaceId = workspaceId;
    const dataset = await loadFullWorkspaceDataset(req.ctx!.workspaceId, req.ctx!.member, req.user!.id);
    const newRecs = generateRecommendations({
      stagnationDays: dataset.workspace.strategyConfig.stagnationDays || 7,
      contacts: dataset.contacts,
      tasks: dataset.tasks,
      logs: dataset.communicationLogs,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      existingRecommendations: dataset.recommendations,
    });

    if (newRecs.length > 0) {
      await db.insert(intelligenceRecommendations).values(
        newRecs.map((r) => ({
          workspaceId: req.ctx!.workspaceId,
          recType: r.recType,
          contextType: r.contextType,
          contextId: r.contextId,
          title: r.title,
          reason: r.reason,
          supportingData: r.supportingData,
          suggestedAction: r.suggestedAction,
          priority: r.priority,
          status: 'pendente',
        }))
      );
    }

    if (newRecs.length > 0) {
      await recordNotification({
        workspaceId: req.ctx!.workspaceId,
        title: 'Análise de Inteligência Actualizada',
        message: `${newRecs.length} novas recomendações geradas a partir dos dados actuais.`,
        category: 'inteligencia',
        linkModule: 'recommendations',
        dedupeKey: `intelligence:${req.ctx!.workspaceId}:${Date.now()}`,
      });
    }

    const updatedDataset = await loadFullWorkspaceDataset(req.ctx!.workspaceId, req.ctx!.member, req.user!.id);
    res.json({
      newRecommendationsCount: newRecs.length,
      recommendations: updatedDataset.recommendations,
    });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao executar motor de inteligência.');
  } finally {
    if (lockedWorkspaceId) intelligenceRefreshesInProgress.delete(lockedWorkspaceId);
  }
});

app.put('/api/crm/recommendations/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'intelligence.manage');
    const nextStatus = req.body?.status;
    const nextOutcome = req.body?.outcome ?? null;
    const outcomeNotes = String(req.body?.outcomeNotes || '').trim();
    if (nextStatus !== 'aplicada' && nextStatus !== 'ignorada') {
      res.status(400).json({ error: 'Estado de recomendação inválido.' });
      return;
    }
    if (
      (nextStatus === 'aplicada' && !['positivo', 'neutro', 'negativo'].includes(nextOutcome)) ||
      (nextStatus === 'ignorada' && nextOutcome !== null)
    ) {
      res.status(400).json({ error: 'Resultado incompatível com o estado da recomendação.' });
      return;
    }
    if (outcomeNotes.length > 2000) {
      res.status(400).json({ error: 'As notas não podem exceder 2000 caracteres.' });
      return;
    }
    const recommendationId = String(req.params.id);
    const [existing] = await db.select().from(intelligenceRecommendations).where(and(
      eq(intelligenceRecommendations.id, recommendationId),
      eq(intelligenceRecommendations.workspaceId, req.ctx!.workspaceId)
    )).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Recomendação não encontrada.' });
      return;
    }
    if (existing.status !== 'pendente') {
      res.status(409).json({ error: 'Esta recomendação já foi resolvida.' });
      return;
    }
    const [updated] = await db
      .update(intelligenceRecommendations)
      .set({
        status: nextStatus,
        outcome: nextOutcome,
        outcomeNotes,
        resolvedAt: new Date(),
      })
      .where(
        and(
          eq(intelligenceRecommendations.id, recommendationId),
          eq(intelligenceRecommendations.workspaceId, req.ctx!.workspaceId),
          eq(intelligenceRecommendations.status, 'pendente')
        )
      )
      .returning();
    if (!updated) {
      res.status(409).json({ error: 'Esta recomendação já foi resolvida.' });
      return;
    }
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Registou resultado da recomendação (${nextStatus} · ${nextOutcome ?? 'sem resultado'})`,
      entityType: 'recommendation',
      entityId: recommendationId,
      details: { outcomeNotes },
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao registar feedback da recomendação.');
  }
});

// Comunicação: Scripts, Objecções, Registos
app.post('/api/crm/scripts', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.create');
    const [created] = await db
      .insert(scripts)
      .values({
        workspaceId: req.ctx!.workspaceId,
        title: String(req.body?.title || '').trim(),
        category: String(req.body?.category || 'Primeiro contacto'),
        objective: String(req.body?.objective || ''),
        channel: String(req.body?.channel || 'WhatsApp'),
        usageContext: String(req.body?.usageContext || ''),
        message: String(req.body?.message || ''),
        argumentsList: Array.isArray(req.body?.argumentsList) ? req.body.argumentsList : [],
        recommendedNextStep: String(req.body?.recommendedNextStep || ''),
        version: Number(req.body?.version) || 1,
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao criar script.');
  }
});

app.put('/api/crm/scripts/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const [updated] = await db
      .update(scripts)
      .set({
        title: req.body?.title,
        category: req.body?.category,
        objective: req.body?.objective,
        channel: req.body?.channel,
        usageContext: req.body?.usageContext,
        message: req.body?.message,
        argumentsList: Array.isArray(req.body?.argumentsList) ? req.body.argumentsList : undefined,
        recommendedNextStep: req.body?.recommendedNextStep,
        archived: typeof req.body?.archived === 'boolean' ? req.body.archived : undefined,
        usageCount: req.body?.usageCount !== undefined ? Number(req.body.usageCount) : undefined,
        successCount: req.body?.successCount !== undefined ? Number(req.body.successCount) : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(scripts.id, String(req.params.id)), eq(scripts.workspaceId, req.ctx!.workspaceId)))
      .returning();
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar script.');
  }
});

app.post('/api/crm/objections', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.create');
    const [created] = await db
      .insert(objections)
      .values({
        workspaceId: req.ctx!.workspaceId,
        category: String(req.body?.category || 'Preço'),
        description: String(req.body?.description || ''),
        possibleReason: String(req.body?.possibleReason || ''),
        diagnosticQuestions: Array.isArray(req.body?.diagnosticQuestions) ? req.body.diagnosticQuestions : [],
        recommendedResponse: String(req.body?.recommendedResponse || ''),
        argumentsList: Array.isArray(req.body?.argumentsList) ? req.body.argumentsList : [],
        nextStep: String(req.body?.nextStep || ''),
        productId: req.body?.productId ? String(req.body.productId) : null,
        stageName: String(req.body?.stageName || ''),
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao registar objecção.');
  }
});

app.put('/api/crm/objections/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const [updated] = await db
      .update(objections)
      .set({
        category: req.body?.category,
        description: req.body?.description,
        possibleReason: req.body?.possibleReason,
        diagnosticQuestions: Array.isArray(req.body?.diagnosticQuestions) ? req.body.diagnosticQuestions : undefined,
        recommendedResponse: req.body?.recommendedResponse,
        argumentsList: Array.isArray(req.body?.argumentsList) ? req.body.argumentsList : undefined,
        nextStep: req.body?.nextStep,
        productId: req.body?.productId !== undefined ? (req.body.productId ? String(req.body.productId) : null) : undefined,
        stageName: req.body?.stageName,
        usageCount: req.body?.usageCount !== undefined ? Number(req.body.usageCount) : undefined,
        successCount: req.body?.successCount !== undefined ? Number(req.body.successCount) : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(objections.id, String(req.params.id)), eq(objections.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Objecção não encontrada.' });
      return;
    }
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar objecção.');
  }
});

app.post('/api/crm/logs', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const occurredAt = req.body?.occurredAt ? new Date(String(req.body.occurredAt)) : new Date();
    const responseAt = req.body?.responseAt ? new Date(String(req.body.responseAt)) : null;
    if (Number.isNaN(occurredAt.getTime()) || (responseAt && Number.isNaN(responseAt.getTime()))) {
      res.status(400).json({ error: 'Indique datas válidas para o contacto e a resposta.' });
      return;
    }
    const [created] = await db
      .insert(communicationLogs)
      .values({
        workspaceId: req.ctx!.workspaceId,
        contactId: req.body?.contactId ? String(req.body.contactId) : null,
        relationshipId: req.body?.relationshipId ? String(req.body.relationshipId) : null,
        referralId: req.body?.referralId ? String(req.body.referralId) : null,
        scriptId: req.body?.scriptId ? String(req.body.scriptId) : null,
        channel: String(req.body?.channel || 'WhatsApp'),
        direction: String(req.body?.direction || 'saida'),
        subject: String(req.body?.subject || ''),
        summary: String(req.body?.summary || ''),
        approach: String(req.body?.approach || ''),
        responseAt,
        nextSteps: String(req.body?.nextSteps || ''),
        occurredAt,
        outcome: String(req.body?.outcome || 'neutro'),
        memberId: req.ctx!.member.id,
      })
      .returning();

    if (req.body?.contactId) {
      await db
        .update(contacts)
        .set({ lastInteractionAt: new Date() })
        .where(and(eq(contacts.id, String(req.body.contactId)), eq(contacts.workspaceId, req.ctx!.workspaceId)));
    }
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao registar interacção.');
  }
});

app.put('/api/crm/logs/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const existingRows = await db.select().from(communicationLogs).where(and(eq(communicationLogs.id, String(req.params.id)), eq(communicationLogs.workspaceId, req.ctx!.workspaceId), eq(communicationLogs.memberId, req.ctx!.member.id))).limit(1);
    const existing = existingRows[0];
    if (!existing) { res.status(404).json({ error: 'Contacto não encontrado ou sem permissão para editar.' }); return; }
    const requestKeys = Object.keys(req.body ?? {});
    const responseOnlyUpdate = requestKeys.length > 0 && requestKeys.every((key) => key === 'responseAt' || key === 'outcome');
    if (existing.dailyReportId && !responseOnlyUpdate) {
      const reportRows = await db.select().from(partnerDailyReports).where(and(eq(partnerDailyReports.id, existing.dailyReportId), eq(partnerDailyReports.workspaceId, req.ctx!.workspaceId))).limit(1);
      if (reportRows[0]?.status !== 'devolvido') { res.status(409).json({ error: 'Este contacto está num relatório enviado ou aprovado e não pode ser editado.' }); return; }
    }
    const update: Record<string, unknown> = {};
    for (const key of ['channel', 'direction', 'subject', 'summary', 'approach', 'nextSteps', 'outcome'] as const) {
      if (req.body?.[key] !== undefined) update[key] = String(req.body[key]);
    }
    for (const key of ['occurredAt', 'responseAt'] as const) {
      if (req.body?.[key] !== undefined) {
        const value = req.body[key] ? new Date(String(req.body[key])) : null;
        if (value && Number.isNaN(value.getTime())) { res.status(400).json({ error: 'Indique uma data válida.' }); return; }
        update[key] = value;
      }
    }
    const [updated] = await db.update(communicationLogs).set(update).where(and(eq(communicationLogs.id, existing.id), eq(communicationLogs.workspaceId, req.ctx!.workspaceId), eq(communicationLogs.memberId, req.ctx!.member.id))).returning();
    if (updated?.contactId && update.occurredAt) {
      await db.update(contacts).set({ lastInteractionAt: update.occurredAt }).where(and(eq(contacts.id, updated.contactId), eq(contacts.workspaceId, req.ctx!.workspaceId)));
    }
    res.json(updated);
  } catch (error) { handleRouteError(res, error, 'Erro ao actualizar contacto.'); }
});

app.post('/api/crm/partner-reports/submit', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const workDate = String(req.body?.workDate || '');
    const parsedWorkDate = new Date(`${workDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate) || Number.isNaN(parsedWorkDate.getTime()) || parsedWorkDate.toISOString().slice(0, 10) !== workDate) { res.status(400).json({ error: 'Indique uma data válida para o relatório.' }); return; }
    const existing = await db.select().from(partnerDailyReports).where(and(eq(partnerDailyReports.workspaceId, req.ctx!.workspaceId), eq(partnerDailyReports.memberId, req.ctx!.member.id), eq(partnerDailyReports.workDate, workDate))).limit(1);
    if (existing[0] && existing[0].status !== 'devolvido') { res.status(409).json({ error: 'Já existe um relatório enviado para aprovação nesta data.' }); return; }
    let report = existing[0];
    if (report) {
      const [updated] = await db.update(partnerDailyReports).set({ status: 'submetido', submittedAt: new Date(), reviewedAt: null, reviewedByMemberId: null, reviewNote: '' }).where(and(eq(partnerDailyReports.id, report.id), eq(partnerDailyReports.workspaceId, req.ctx!.workspaceId))).returning();
      report = updated;
    } else {
      const [created] = await db.insert(partnerDailyReports).values({ workspaceId: req.ctx!.workspaceId, memberId: req.ctx!.member.id, workDate, status: 'submetido', submittedAt: new Date() }).returning();
      report = created;
    }
    const workspaceRows = await db.select().from(workspaces).where(eq(workspaces.id, req.ctx!.workspaceId)).limit(1);
    const timezone = workspaceRows[0]?.timezone || 'Africa/Luanda';
    const logs = await db.select().from(communicationLogs).where(and(eq(communicationLogs.workspaceId, req.ctx!.workspaceId), eq(communicationLogs.memberId, req.ctx!.member.id)));
    const dayLogs = logs.filter((log) => log.relationshipId && dateInTimezone(log.occurredAt, timezone) === workDate && !log.dailyReportId);
    for (const log of dayLogs) {
      await db.update(communicationLogs).set({ dailyReportId: report.id }).where(and(eq(communicationLogs.id, log.id), eq(communicationLogs.workspaceId, req.ctx!.workspaceId)));
    }
    res.status(201).json({ report, interactionCount: dayLogs.length });
  } catch (error) { handleRouteError(res, error, 'Erro ao enviar relatório para aprovação.'); }
});

app.put('/api/crm/partner-reports/:id/review', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'partnerReports.review');
    const status = String(req.body?.status || '');
    if (!['aprovado', 'devolvido'].includes(status)) { res.status(400).json({ error: 'Estado de aprovação inválido.' }); return; }
    const reportsToReview = await db.select().from(partnerDailyReports).where(and(eq(partnerDailyReports.id, String(req.params.id)), eq(partnerDailyReports.workspaceId, req.ctx!.workspaceId))).limit(1);
    if (!reportsToReview[0]) { res.status(404).json({ error: 'Relatório não encontrado.' }); return; }
    if (reportsToReview[0].memberId === req.ctx!.member.id) { res.status(403).json({ error: 'Não pode aprovar o próprio relatório.' }); return; }
    const [updated] = await db.update(partnerDailyReports).set({ status, reviewedAt: new Date(), reviewedByMemberId: req.ctx!.member.id, reviewNote: String(req.body?.reviewNote || '') }).where(and(eq(partnerDailyReports.id, String(req.params.id)), eq(partnerDailyReports.workspaceId, req.ctx!.workspaceId))).returning();
    if (!updated) { res.status(404).json({ error: 'Relatório não encontrado.' }); return; }
    if (status === 'devolvido') {
      const logs = await db.select().from(communicationLogs).where(and(eq(communicationLogs.workspaceId, req.ctx!.workspaceId), eq(communicationLogs.dailyReportId, updated.id)));
      for (const log of logs) await db.update(communicationLogs).set({ dailyReportId: null }).where(and(eq(communicationLogs.id, log.id), eq(communicationLogs.workspaceId, req.ctx!.workspaceId)));
    }
    res.json(updated);
  } catch (error) { handleRouteError(res, error, 'Erro ao rever relatório.'); }
});

app.post('/api/crm/attendance/punch', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'attendance.view');
    const action = String(req.body?.action || '');
    if (!['iniciar', 'almoco', 'regresso', 'saida'].includes(action)) { res.status(400).json({ error: 'Marcação inválida.' }); return; }
    const workspacesForAttendance = await db.select().from(workspaces).where(eq(workspaces.id, req.ctx!.workspaceId)).limit(1);
    const timezone = workspacesForAttendance[0]?.timezone || 'Africa/Luanda';
    const now = new Date();
    const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = (type: string) => dateParts.find((item) => item.type === type)?.value || '';
    const workDate = `${part('year')}-${part('month')}-${part('day')}`;
    const activeRows = await db.select().from(attendanceRecords).where(and(eq(attendanceRecords.workspaceId, req.ctx!.workspaceId), eq(attendanceRecords.memberId, req.ctx!.member.id), eq(attendanceRecords.workDate, workDate))).limit(1);
    const active = activeRows.find((record) => !record.endedAt);
    if (action === 'iniciar') {
      const todayRows = await db.select().from(attendanceRecords).where(and(eq(attendanceRecords.workspaceId, req.ctx!.workspaceId), eq(attendanceRecords.memberId, req.ctx!.member.id), eq(attendanceRecords.workDate, workDate))).limit(1);
      if (todayRows.length) { res.status(409).json({ error: 'A jornada de hoje já foi iniciada.' }); return; }
      const [created] = await db.insert(attendanceRecords).values({ workspaceId: req.ctx!.workspaceId, memberId: req.ctx!.member.id, workDate, startedAt: now }).returning();
      res.status(201).json(created); return;
    }
    if (!active) { res.status(409).json({ error: 'Não existe uma jornada em curso.' }); return; }
    let patch: Record<string, unknown>;
    if (action === 'almoco') {
      if (active.lunchStartedAt) { res.status(409).json({ error: 'O início do almoço já foi registado.' }); return; }
      patch = { lunchStartedAt: now };
    } else if (action === 'regresso') {
      if (!active.lunchStartedAt || active.lunchEndedAt) { res.status(409).json({ error: 'Registe o início do almoço antes do regresso.' }); return; }
      patch = { lunchEndedAt: now };
    } else {
      if (active.lunchStartedAt && !active.lunchEndedAt) { res.status(409).json({ error: 'Registe o regresso do almoço antes de terminar a jornada.' }); return; }
      patch = { endedAt: now };
    }
    const [updated] = await db.update(attendanceRecords).set(patch).where(and(eq(attendanceRecords.id, active.id), eq(attendanceRecords.workspaceId, req.ctx!.workspaceId))).returning();
    res.json(updated);
  } catch (error) { handleRouteError(res, error, 'Erro ao registar assiduidade.'); }
});

// Produtos & Serviços
app.post('/api/crm/products', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'settings.manage');
    const [created] = await db
      .insert(products)
      .values({
        workspaceId: req.ctx!.workspaceId,
        name: String(req.body?.name || '').trim(),
        code: String(req.body?.code || ''),
        category: String(req.body?.category || 'Geral'),
        businessArea: String(req.body?.businessArea || ''),
        itemType: String(req.body?.itemType || 'servico'),
        description: String(req.body?.description || ''),
        price: String(Number(req.body?.price) || 0),
        cost: String(Number(req.body?.cost) || 0),
        currency: String(req.body?.currency || 'AOA'),
        status: String(req.body?.status || 'activo'),
        commercialConditions: String(req.body?.commercialConditions || ''),
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao criar produto/serviço.');
  }
});

app.put('/api/crm/products/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'settings.manage');
    const [updated] = await db
      .update(products)
      .set({
        name: req.body?.name ? String(req.body.name).trim() : undefined,
        code: req.body?.code !== undefined ? String(req.body.code) : undefined,
        category: req.body?.category !== undefined ? String(req.body.category) : undefined,
        businessArea: req.body?.businessArea !== undefined ? String(req.body.businessArea) : undefined,
        itemType: req.body?.itemType !== undefined ? String(req.body.itemType) : undefined,
        description: req.body?.description !== undefined ? String(req.body.description) : undefined,
        price: req.body?.price !== undefined ? String(Number(req.body.price) || 0) : undefined,
        cost: req.body?.cost !== undefined ? String(Number(req.body.cost) || 0) : undefined,
        currency: req.body?.currency !== undefined ? String(req.body.currency) : undefined,
        status: req.body?.status !== undefined ? String(req.body.status) : undefined,
        commercialConditions:
          req.body?.commercialConditions !== undefined ? String(req.body.commercialConditions) : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(products.id, String(req.params.id)), eq(products.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Produto/serviço não encontrado.' });
      return;
    }
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar produto/serviço.');
  }
});

// Tarefas
app.post('/api/crm/tasks', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const [created] = await db
      .insert(tasks)
      .values({
        workspaceId: req.ctx!.workspaceId,
        title: String(req.body?.title || '').trim(),
        description: String(req.body?.description || ''),
        taskType: String(req.body?.taskType || 'seguimento'),
        dueDate: String(req.body?.dueDate || new Date().toISOString().slice(0, 10)),
        dueTime: String(req.body?.dueTime || '09:00'),
        priority: String(req.body?.priority || 'media'),
        status: String(req.body?.status || 'pendente'),
        ownerMemberId: req.body?.ownerMemberId ? String(req.body.ownerMemberId) : req.ctx!.member.id,
        contactId: req.body?.contactId ? String(req.body.contactId) : null,
        relationshipId: req.body?.relationshipId ? String(req.body.relationshipId) : null,
        referralId: req.body?.referralId ? String(req.body.referralId) : null,
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao criar tarefa.');
  }
});

app.put('/api/crm/tasks/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'contacts.edit');
    const status = req.body?.status;
    const allowedStatuses = ['pendente', 'em_andamento', 'concluida', 'cancelada', 'atrasada'];
    if (status !== undefined && !allowedStatuses.includes(status)) {
      res.status(400).json({ error: 'Estado de tarefa inválido.' });
      return;
    }
    const [updated] = await db
      .update(tasks)
      .set({
        title: req.body?.title ? String(req.body.title).trim() : undefined,
        description: req.body?.description !== undefined ? String(req.body.description) : undefined,
        taskType: req.body?.taskType !== undefined ? String(req.body.taskType) : undefined,
        status,
        completedAt: status !== undefined ? (status === 'concluida' ? new Date() : null) : undefined,
        dueDate: req.body?.dueDate,
        dueTime: req.body?.dueTime,
        priority: req.body?.priority,
        ownerMemberId:
          req.body?.ownerMemberId !== undefined
            ? req.body.ownerMemberId
              ? String(req.body.ownerMemberId)
              : null
            : undefined,
        contactId: req.body?.contactId !== undefined ? (req.body.contactId ? String(req.body.contactId) : null) : undefined,
        relationshipId:
          req.body?.relationshipId !== undefined ? (req.body.relationshipId ? String(req.body.relationshipId) : null) : undefined,
        referralId:
          req.body?.referralId !== undefined ? (req.body.referralId ? String(req.body.referralId) : null) : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(tasks.id, String(req.params.id)), eq(tasks.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Tarefa não encontrada.' });
      return;
    }
    if (status === 'concluida' || status === 'cancelada') {
      await db.update(notifications).set({ isRead: true }).where(and(
        eq(notifications.workspaceId, req.ctx!.workspaceId),
        eq(notifications.linkModule, 'tasks'),
        eq(notifications.linkRecordId, String(req.params.id)),
        eq(notifications.isRead, false)
      ));
    }
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar tarefa.');
  }
});

// Vendas & Pagamentos
app.post('/api/crm/sales', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const requestedPartnerId = req.body?.referredByContactId ? String(req.body.referredByContactId) : '';
    const resolvedPartnerId = requestedPartnerId;
    if (resolvedPartnerId) {
      const priorReferrals = await db.select().from(referrals).where(and(
        eq(referrals.workspaceId, req.ctx!.workspaceId),
        eq(referrals.partnerContactId, resolvedPartnerId),
        eq(referrals.clientContactId, String(req.body?.contactId || ''))
      ));
      const partnerRels = await db.select().from(contactRelationships).where(eq(contactRelationships.workspaceId, req.ctx!.workspaceId));
      if (!priorReferrals.length && !isPartner(partnerRels as ContactRelationship[], resolvedPartnerId)) {
        res.status(400).json({ error: 'A origem seleccionada não está associada como parceiro.' });
        return;
      }
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const grossAmount =
      items.length > 0
        ? items.reduce(
            (sum: number, i: { quantity: number; unitPrice: number }) =>
              sum + (Number(i.quantity) || 1) * (Number(i.unitPrice) || 0),
            0
          )
        : Number(req.body?.grossAmount) || 0;
    const discountAmount = Number(req.body?.discountAmount) || 0;
    const finalAmount = Math.max(0, grossAmount - discountAmount);

    const [created] = await db
      .insert(sales)
      .values({
        workspaceId: req.ctx!.workspaceId,
        saleNumber: String(req.body?.saleNumber || `VND-${Date.now().toString().slice(-6)}`),
        contactId: String(req.body.contactId),
        referredByContactId: resolvedPartnerId || null,
        grossAmount: String(grossAmount),
        discountAmount: String(discountAmount),
        finalAmount: String(finalAmount),
        paidAmount: '0',
        currency: String(req.body?.currency || 'AOA'),
        saleDate: String(req.body?.saleDate || new Date().toISOString().slice(0, 10)),
        ownerMemberId: req.body?.ownerMemberId ? String(req.body.ownerMemberId) : req.ctx!.member.id,
        status: 'pendente',
        notes: String(req.body?.notes || ''),
      })
      .returning();

    if (items.length > 0) {
      await db.insert(saleItems).values(
        items.map((i: Record<string, unknown>) => {
          const q = Number(i.quantity) || 1;
          const p = Number(i.unitPrice) || 0;
          return {
            workspaceId: req.ctx!.workspaceId,
            saleId: created.id,
            productId: i.productId ? String(i.productId) : null,
            description: String(i.description || 'Item'),
            quantity: String(q),
            unitPrice: String(p),
            totalPrice: String(q * p),
          };
        })
      );
    }

    // Preservar atribuição comercial da indicação ao concretizar venda
    if (created.referredByContactId) {
      await db
        .update(referrals)
        .set({ saleId: created.id, stageStatus: 'concretizada', updatedAt: new Date() })
        .where(
          and(
            eq(referrals.workspaceId, req.ctx!.workspaceId),
            eq(referrals.partnerContactId, created.referredByContactId),
            eq(referrals.clientContactId, created.contactId)
          )
        );
    }

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Registou venda ${created.saleNumber}`,
      entityType: 'sale',
      entityId: created.id,
    });
    await recordNotification({
      workspaceId: req.ctx!.workspaceId,
      title: `Nova venda registada: ${created.saleNumber}`,
      message: `Valor final de ${finalAmount} ${created.currency}.`,
      category: 'venda',
      linkModule: 'sales',
      linkRecordId: created.id,
      dedupeKey: `sale-created:${created.id}`,
    });
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao registar venda.');
  }
});

app.post('/api/crm/payments', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const saleId = String(req.body?.saleId || '');
    const amount = Number(req.body?.amount) || 0;
    if (!saleId || amount <= 0) {
      res.status(400).json({ error: 'Venda e montante positivo são obrigatórios.' });
      return;
    }

    const [sale] = await db
      .select()
      .from(sales)
      .where(and(eq(sales.id, saleId), eq(sales.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!sale) {
      res.status(404).json({ error: 'Venda não encontrada.' });
      return;
    }

    const [payment] = await db
      .insert(payments)
      .values({
        workspaceId: req.ctx!.workspaceId,
        saleId,
        amount: String(amount),
        paymentDate: String(req.body?.paymentDate || new Date().toISOString().slice(0, 10)),
        method: String(req.body?.method || 'transferencia'),
        reference: String(req.body?.reference || ''),
        notes: String(req.body?.notes || ''),
      })
      .returning();

    const newPaid = (Number(sale.paidAmount) || 0) + amount;
    const finalAmount = Number(sale.finalAmount) || 0;
    const newStatus = newPaid >= finalAmount ? 'pago' : newPaid > 0 ? 'parcial' : 'pendente';

    const [updatedSale] = await db
      .update(sales)
      .set({ paidAmount: String(newPaid), status: newStatus, updatedAt: new Date() })
      .where(eq(sales.id, saleId))
      .returning();

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Registou pagamento de ${amount} ${sale.currency} na venda ${sale.saleNumber}`,
      entityType: 'payment',
      entityId: payment.id,
    });

    if (newStatus === 'pago') {
      await recordNotification({
        workspaceId: req.ctx!.workspaceId,
        title: `Venda totalmente paga: ${sale.saleNumber}`,
        message: `Recebimento concluído (${finalAmount} ${sale.currency}).`,
        category: 'pagamento',
        linkModule: 'sales',
        linkRecordId: sale.id,
        dedupeKey: `sale-paid:${sale.id}`,
      });
    }

    res.status(201).json({ payment, sale: updatedSale });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao registar pagamento.');
  }
});

app.put('/api/crm/sales/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const saleId = String(req.params.id);
    const [existing] = await db
      .select()
      .from(sales)
      .where(and(eq(sales.id, saleId), eq(sales.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Venda não encontrada.' });
      return;
    }
    if (existing.status === 'cancelada') {
      res.status(400).json({ error: 'Não é possível editar uma venda cancelada.' });
      return;
    }

    const cancelling = req.body?.status === 'cancelada';
    const hasPayments = Number(existing.paidAmount) > 0;
    if (cancelling && hasPayments) {
      res.status(400).json({ error: 'A venda tem pagamentos registados. Remova-os antes de cancelar.' });
      return;
    }
    if (!cancelling && hasPayments) {
      res.status(400).json({ error: 'A venda já tem pagamentos registados e não pode ser editada. Cancele-a e registe uma nova.' });
      return;
    }

    if (cancelling) {
      const [updated] = await db
        .update(sales)
        .set({ status: 'cancelada', updatedAt: new Date() })
        .where(eq(sales.id, saleId))
        .returning();
      if (existing.referredByContactId) {
        await db
          .update(referrals)
          .set({ stageStatus: 'em_negociacao', saleId: null, updatedAt: new Date() })
          .where(
            and(
              eq(referrals.workspaceId, req.ctx!.workspaceId),
              eq(referrals.saleId, saleId)
            )
          );
      }
      await recordAuditLog({
        workspaceId: req.ctx!.workspaceId,
        actorMemberId: req.ctx!.member.id,
        actorEmail: req.ctx!.member.invitedEmail,
        action: `Cancelou a venda ${existing.saleNumber}`,
        entityType: 'sale',
        entityId: saleId,
      });
      res.json(updated);
      return;
    }

    const items = Array.isArray(req.body?.items) ? req.body.items : null;
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (req.body?.contactId !== undefined) patch.contactId = String(req.body.contactId);
    if (req.body?.referredByContactId !== undefined) patch.referredByContactId = req.body.referredByContactId ? String(req.body.referredByContactId) : null;
    if (req.body?.ownerMemberId !== undefined) patch.ownerMemberId = req.body.ownerMemberId ? String(req.body.ownerMemberId) : null;
    if (req.body?.saleDate !== undefined) patch.saleDate = String(req.body.saleDate);
    if (req.body?.notes !== undefined) patch.notes = String(req.body.notes);
    if (req.body?.discountAmount !== undefined || items) {
      const grossAmount = items && items.length > 0
        ? items.reduce((sum: number, i: { quantity: number; unitPrice: number }) => sum + (Number(i.quantity) || 1) * (Number(i.unitPrice) || 0), 0)
        : Number(existing.grossAmount) || 0;
      const discountAmount = req.body?.discountAmount !== undefined ? Number(req.body.discountAmount) || 0 : Number(existing.discountAmount) || 0;
      patch.grossAmount = String(grossAmount);
      patch.discountAmount = String(discountAmount);
      patch.finalAmount = String(Math.max(0, grossAmount - discountAmount));
    }

    const [updated] = await db.update(sales).set(patch).where(eq(sales.id, saleId)).returning();

    if (items) {
      await db.delete(saleItems).where(and(eq(saleItems.saleId, saleId), eq(saleItems.workspaceId, req.ctx!.workspaceId)));
      if (items.length > 0) {
        await db.insert(saleItems).values(
          items.map((i: Record<string, unknown>) => {
            const q = Number(i.quantity) || 1;
            const p = Number(i.unitPrice) || 0;
            return {
              workspaceId: req.ctx!.workspaceId,
              saleId,
              productId: i.productId ? String(i.productId) : null,
              description: String(i.description || 'Item'),
              quantity: String(q),
              unitPrice: String(p),
              totalPrice: String(q * p),
            };
          })
        );
      }
    }

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Actualizou a venda ${existing.saleNumber}`,
      entityType: 'sale',
      entityId: saleId,
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar venda.');
  }
});

app.delete('/api/crm/payments/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const paymentId = String(req.params.id);
    const [payment] = await db
      .select()
      .from(payments)
      .where(and(eq(payments.id, paymentId), eq(payments.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!payment) {
      res.status(404).json({ error: 'Pagamento não encontrado.' });
      return;
    }
    const [sale] = await db
      .select()
      .from(sales)
      .where(and(eq(sales.id, payment.saleId), eq(sales.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    await db.delete(payments).where(eq(payments.id, paymentId));
    if (sale) {
      const remaining = await db
        .select()
        .from(payments)
        .where(and(eq(payments.saleId, sale.id), eq(payments.workspaceId, req.ctx!.workspaceId)));
      const newPaid = remaining.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const finalAmount = Number(sale.finalAmount) || 0;
      const newStatus = newPaid >= finalAmount ? 'pago' : newPaid > 0 ? 'parcial' : 'pendente';
      await db
        .update(sales)
        .set({ paidAmount: String(newPaid), status: newStatus, updatedAt: new Date() })
        .where(eq(sales.id, sale.id));
    }
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Removeu pagamento de ${payment.amount} ${sale?.currency ?? ''} na venda ${sale?.saleNumber ?? payment.saleId}`,
      entityType: 'payment',
      entityId: paymentId,
    });
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao remover pagamento.');
  }
});

// Pagamentos de comissão só são criados pela confirmação de um saque
// (PUT /api/crm/commission-withdrawals/:id/confirm) — caminho único, sem duplicação.

function strField(body: Record<string, unknown>, key: string): string {
  return String(body?.[key] ?? '').trim();
}

const COMMISSION_DOCUMENTS_BUCKET = 'commission-documents';
const DOCUMENT_EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/**
 * Faz upload de um documento (base64 data URL do browser) para o bucket privado
 * de documentos das comissões. Devolve o path do objecto ou null se o upload
 * falhar (nesse caso mantém-se o dataUrl inline, para não perder o ficheiro).
 */
async function uploadCommissionDocument(segments: string[], dataUrl: string): Promise<string | null> {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/s);
  if (!match) return null;
  const mime = match[1].split(';')[0].toLowerCase();
  const ext = DOCUMENT_EXT_BY_MIME[mime];
  if (!ext) return null;
  const baseUrl = (process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'] || '').replace(/\/$/, '');
  const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!baseUrl || !serviceKey) return null;
  const objectPath = `${segments.map((s) => s.replace(/[^A-Za-z0-9_-]/g, '')).join('/')}/${crypto.randomUUID()}.${ext}`;
  try {
    const res = await fetch(`${baseUrl}/storage/v1/object/${COMMISSION_DOCUMENTS_BUCKET}/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': mime,
        'x-upsert': 'false',
      },
      body: Buffer.from(match[2], 'base64'),
    });
    if (!res.ok) {
      console.warn(`[commission-documents] upload falhou (${res.status}): ${await res.text()}`);
      return null;
    }
    return objectPath;
  } catch (error) {
    console.warn('[commission-documents] upload falhou:', error);
    return null;
  }
}

interface WithdrawalDocumentResolution {
  path: string;
  dataUrlToStore: string;
}

/**
 * Resolve um documento enviado pelo formulário: se for um data URL novo, faz
 * upload e devolve o path; se for uma URL já existente (pré-preenchida), mantém
 * o path/dataUrl actuais da linha.
 */
async function resolveWithdrawalDocument(
  segments: string[],
  incomingDataUrl: string,
  currentPath: string,
  currentDataUrl: string
): Promise<WithdrawalDocumentResolution> {
  if (incomingDataUrl.startsWith('data:')) {
    const path = await uploadCommissionDocument(segments, incomingDataUrl);
    return path ? { path, dataUrlToStore: '' } : { path: currentPath, dataUrlToStore: incomingDataUrl };
  }
  return { path: currentPath, dataUrlToStore: currentDataUrl };
}

function dateFieldOrNull(body: Record<string, unknown>, key: string): string | null {
  const value = strField(body, key).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

// --- Link público do primeiro saque (preenchimento pelo parceiro, sem login) ---
// Token bruto aleatório entregue ao parceiro; a BD guarda só o hash SHA-256.
// Válido 7 dias e um único uso (ver kycLink.ts). As respostas públicas nunca
// distinguem token inexistente/expirado/consumido/revogado.
const PUBLIC_KYC_GENERIC_ERROR = 'Este link é inválido ou expirou. Peça um novo link à equipa SCI.';
const publicKycAttempts = new Map<string, number[]>();

function publicKycRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (publicKycAttempts.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  publicKycAttempts.set(key, recent);
  return recent.length > 20;
}

function kycLinkDateIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const text = String(value);
  return text || null;
}

function serializeWithdrawalKycLink(link: Record<string, any> | null) {
  if (!link) return { state: 'sem_link' as const, expiresAt: null, consumedAt: null, revokedAt: null, createdAt: null };
  const state = link.consumedAt
    ? 'consumido'
    : link.revokedAt
      ? 'revogado'
      : isWithdrawalKycLinkUsable(link)
        ? 'activo'
        : 'expirado';
  return {
    state,
    expiresAt: kycLinkDateIso(link.expiresAt),
    consumedAt: kycLinkDateIso(link.consumedAt),
    revokedAt: kycLinkDateIso(link.revokedAt),
    createdAt: kycLinkDateIso(link.createdAt),
  };
}

function validateWithdrawalKycBody(withdrawal: Record<string, any>, body: Record<string, unknown>): string | null {
  return getWithdrawalRequestValidationError(
    {
      partnerContactId: String(withdrawal.partnerContactId),
      amount: Number(withdrawal.amount) || 0,
      fullNameIdentity: strField(body, 'fullNameIdentity'),
      birthDate: strField(body, 'birthDate'),
      biNumber: strField(body, 'biNumber'),
      biIssueDate: strField(body, 'biIssueDate'),
      biExpiryDate: strField(body, 'biExpiryDate'),
      province: strField(body, 'province'),
      municipality: strField(body, 'municipality'),
      address: strField(body, 'address'),
      phone: strField(body, 'phone'),
      whatsapp: strField(body, 'whatsapp'),
      email: strField(body, 'email'),
      payoutMethod: strField(body, 'payoutMethod'),
      accountHolder: strField(body, 'accountHolder'),
      bankName: strField(body, 'bankName'),
      accountNumber: strField(body, 'accountNumber'),
      iban: strField(body, 'iban'),
      multicaixaPhone: strField(body, 'multicaixaPhone'),
      biDocumentDataUrl: strField(body, 'biDocumentDataUrl'),
      truthConfirmed: Boolean(body.truthConfirmed),
      termsAccepted: Boolean(body.termsAccepted),
    },
    { isFirstWithdrawal: true, availableBalance: Number(withdrawal.amount) || 0 }
  );
}

/**
 * Grava os dados A–D numa requisição (fase 2, pré-pagamento) e marca-a
 * `validada`. Caminho único usado pelo preenchimento interno (staff) e pelo
 * link público (parceiro). Pressupõe a validação já feita. NÃO efectua o
 * pagamento — esse continua a ser o PUT .../confirm.
 */
async function applyWithdrawalKycDetails(params: {
  workspaceId: string;
  withdrawal: Record<string, any>;
  body: Record<string, unknown>;
  actorMemberId: string;
  actorEmail: string;
  auditAction: string;
}): Promise<Record<string, any>> {
  const { workspaceId, withdrawal, body } = params;
  const docSegments = [workspaceId, String(withdrawal.partnerContactId)];
  const biDoc = await resolveWithdrawalDocument(
    [...docSegments, 'bi'],
    strField(body, 'biDocumentDataUrl'),
    String(withdrawal.biDocumentPath || ''),
    String(withdrawal.biDocumentDataUrl || '')
  );
  const photoDoc = await resolveWithdrawalDocument(
    [...docSegments, 'foto'],
    strField(body, 'partnerPhotoDataUrl'),
    String(withdrawal.partnerPhotoPath || ''),
    String(withdrawal.partnerPhotoDataUrl || '')
  );
  const [updated] = await db
    .update(commissionWithdrawals)
    .set({
      status: 'validada',
      fullNameIdentity: strField(body, 'fullNameIdentity'),
      birthDate: dateFieldOrNull(body, 'birthDate'),
      biNumber: strField(body, 'biNumber'),
      biIssueDate: dateFieldOrNull(body, 'biIssueDate'),
      biExpiryDate: dateFieldOrNull(body, 'biExpiryDate'),
      province: strField(body, 'province'),
      municipality: strField(body, 'municipality'),
      address: strField(body, 'address'),
      phone: strField(body, 'phone'),
      whatsapp: strField(body, 'whatsapp'),
      email: strField(body, 'email'),
      payoutMethod: strField(body, 'payoutMethod') || 'transferencia',
      accountHolder: strField(body, 'accountHolder'),
      bankName: strField(body, 'bankName'),
      accountNumber: strField(body, 'accountNumber'),
      iban: strField(body, 'iban'),
      multicaixaPhone: strField(body, 'multicaixaPhone'),
      partnerPhotoName: strField(body, 'partnerPhotoDataUrl').startsWith('data:')
        ? strField(body, 'partnerPhotoName').slice(0, 255)
        : String(withdrawal.partnerPhotoName || ''),
      partnerPhotoPath: photoDoc.path,
      partnerPhotoDataUrl: photoDoc.dataUrlToStore,
      biDocumentName: strField(body, 'biDocumentName').slice(0, 255),
      biDocumentDataUrl: biDoc.dataUrlToStore,
      biDocumentPath: biDoc.path,
      truthConfirmed: Boolean(body.truthConfirmed),
      termsAccepted: Boolean(body.termsAccepted),
      updatedAt: new Date(),
    })
    .where(eq(commissionWithdrawals.id, withdrawal.id))
    .returning();
  await recordAuditLog({
    workspaceId,
    actorMemberId: params.actorMemberId,
    actorEmail: params.actorEmail,
    action: params.auditAction,
    entityType: 'commission_withdrawal',
    entityId: String(withdrawal.id),
  });
  return updated as Record<string, any>;
}

async function loadLatestWithdrawalKycLink(withdrawalId: string): Promise<Record<string, any> | null> {
  const rows = await db
    .select()
    .from(withdrawalKycLinks)
    .where(eq(withdrawalKycLinks.withdrawalId, withdrawalId))
    .orderBy(desc(withdrawalKycLinks.createdAt))
    .limit(1);
  return (rows[0] as Record<string, any> | undefined) ?? null;
}

async function revokeActiveWithdrawalKycLinks(withdrawalId: string): Promise<void> {
  const rows = await db
    .select()
    .from(withdrawalKycLinks)
    .where(eq(withdrawalKycLinks.withdrawalId, withdrawalId));
  for (const row of rows as Array<Record<string, any>>) {
    if (!row.consumedAt && !row.revokedAt) {
      await db
        .update(withdrawalKycLinks)
        .set({ revokedAt: new Date(), updatedAt: new Date() })
        .where(eq(withdrawalKycLinks.id, row.id));
    }
  }
}

async function loadPublicWithdrawalKycLink(token: string): Promise<{
  link: Record<string, any>;
  withdrawal: Record<string, any>;
} | null> {
  const tokenHash = hashWithdrawalKycToken(token);
  const [link] = await db
    .select()
    .from(withdrawalKycLinks)
    .where(eq(withdrawalKycLinks.tokenHash, tokenHash))
    .limit(1);
  if (!link) return null;
  const linkRow = link as Record<string, any>;
  if (!isWithdrawalKycLinkUsable(linkRow)) return null;
  const [withdrawal] = await db
    .select()
    .from(commissionWithdrawals)
    .where(and(eq(commissionWithdrawals.id, String(linkRow.withdrawalId)), eq(commissionWithdrawals.workspaceId, String(linkRow.workspaceId))))
    .limit(1);
  if (!withdrawal || (withdrawal as Record<string, any>).status !== 'pendente') return null;
  return { link: linkRow, withdrawal: withdrawal as Record<string, any> };
}

app.post('/api/crm/commission-withdrawals', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const partnerContactId = strField(body, 'partnerContactId');
    const amount = Number(body.amount) || 0;
    if (!partnerContactId) {
      res.status(400).json({ error: 'Seleccione o parceiro.' });
      return;
    }
    const [partner] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, partnerContactId), eq(contacts.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!partner) {
      res.status(404).json({ error: 'Parceiro não encontrado.' });
      return;
    }
    const [saleRows, paymentRows, withdrawalRows] = await Promise.all([
      db.select().from(sales).where(eq(sales.workspaceId, req.ctx!.workspaceId)),
      db.select().from(commissionPayments).where(and(eq(commissionPayments.workspaceId, req.ctx!.workspaceId), eq(commissionPayments.partnerContactId, partnerContactId))),
      db.select().from(commissionWithdrawals).where(and(eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId), eq(commissionWithdrawals.partnerContactId, partnerContactId))),
    ]);
    const withdrawals = withdrawalRows as unknown as Array<Record<string, any>>;
    const isFirst = withdrawals.length === 0;
    const available = getPartnerAvailableBalance(
      saleRows as never,
      paymentRows as never,
      withdrawals as never,
      partnerContactId
    );
    const validationError = getWithdrawalRequestValidationError(
      {
        partnerContactId,
        amount,
        fullNameIdentity: strField(body, 'fullNameIdentity'),
        birthDate: strField(body, 'birthDate'),
        biNumber: strField(body, 'biNumber'),
        biIssueDate: strField(body, 'biIssueDate'),
        biExpiryDate: strField(body, 'biExpiryDate'),
        province: strField(body, 'province'),
        municipality: strField(body, 'municipality'),
        address: strField(body, 'address'),
        phone: strField(body, 'phone'),
        whatsapp: strField(body, 'whatsapp'),
        email: strField(body, 'email'),
        payoutMethod: strField(body, 'payoutMethod'),
        accountHolder: strField(body, 'accountHolder'),
        bankName: strField(body, 'bankName'),
        accountNumber: strField(body, 'accountNumber'),
        iban: strField(body, 'iban'),
        multicaixaPhone: strField(body, 'multicaixaPhone'),
        biDocumentDataUrl: strField(body, 'biDocumentDataUrl'),
        truthConfirmed: Boolean(body.truthConfirmed),
        termsAccepted: Boolean(body.termsAccepted),
      },
      // Fase 1: requisição simples — dados A–D só na fase pré-pagamento.
      { isFirstWithdrawal: false, availableBalance: available }
    );
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }
    const priorKyc = [...withdrawals]
      .filter((w) => String(w.biNumber || '').trim() !== '')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    const pick = (key: string, fallback: string) => strField(body, key) || String(priorKyc?.[key] ?? fallback);
    const [created] = await db
      .insert(commissionWithdrawals)
      .values({
        workspaceId: req.ctx!.workspaceId,
        partnerContactId,
        amount: String(amount),
        availableBalanceAtRequest: String(Math.round(available * 100) / 100),
        status: 'pendente',
        isFirstWithdrawal: isFirst,
        requestDate: dateFieldOrNull(body, 'requestDate') || new Date().toISOString().slice(0, 10),
        requestedByMemberId: req.ctx!.member.id,
        fullNameIdentity: pick('fullNameIdentity', ''),
        birthDate: dateFieldOrNull(body, 'birthDate') || (priorKyc?.birthDate ? String(priorKyc.birthDate).slice(0, 10) : null),
        biNumber: pick('biNumber', ''),
        biIssueDate: dateFieldOrNull(body, 'biIssueDate') || (priorKyc?.biIssueDate ? String(priorKyc.biIssueDate).slice(0, 10) : null),
        biExpiryDate: dateFieldOrNull(body, 'biExpiryDate') || (priorKyc?.biExpiryDate ? String(priorKyc.biExpiryDate).slice(0, 10) : null),
        province: pick('province', ''),
        municipality: pick('municipality', ''),
        address: pick('address', ''),
        phone: pick('phone', ''),
        whatsapp: pick('whatsapp', ''),
        email: pick('email', ''),
        payoutMethod: pick('payoutMethod', 'transferencia'),
        accountHolder: pick('accountHolder', ''),
        bankName: pick('bankName', ''),
        accountNumber: pick('accountNumber', ''),
        iban: pick('iban', ''),
        multicaixaPhone: pick('multicaixaPhone', ''),
        partnerPhotoName: pick('partnerPhotoName', '').slice(0, 255),
        partnerPhotoPath: pick('partnerPhotoPath', ''),
        partnerPhotoDataUrl: pick('partnerPhotoDataUrl', ''),
        biDocumentName: pick('biDocumentName', '').slice(0, 255),
        biDocumentDataUrl: pick('biDocumentDataUrl', ''),
        biDocumentPath: pick('biDocumentPath', ''),
        truthConfirmed: Boolean(body.truthConfirmed) || Boolean(priorKyc?.truthConfirmed),
        termsAccepted: Boolean(body.termsAccepted) || Boolean(priorKyc?.termsAccepted),
        paymentDate: null,
        paymentReference: '',
        paymentMethod: 'transferencia',
        paymentProofName: '',
        paymentProofDataUrl: '',
        paymentProofPath: '',
        associatedSaleIds: [],
        confirmedByMemberId: null,
        confirmedAt: null,
        commissionPaymentId: null,
        notes: strField(body, 'notes'),
      })
      .returning();
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Registou requisição de saque de ${amount} do parceiro ${partner.fullName}`,
      entityType: 'commission_withdrawal',
      entityId: created.id,
    });
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao registar requisição de saque.');
  }
});

// Fase 2 (pré-pagamento): completar os dados A–D do primeiro saque. NÃO paga.
app.put('/api/crm/commission-withdrawals/:id/kyc-details', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const withdrawalId = String(req.params.id || '');
    const [withdrawal] = await db
      .select()
      .from(commissionWithdrawals)
      .where(and(eq(commissionWithdrawals.id, withdrawalId), eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!withdrawal) {
      res.status(404).json({ error: 'Requisição de saque não encontrada.' });
      return;
    }
    if (withdrawal.status !== 'pendente' && withdrawal.status !== 'validada') {
      res.status(409).json({ error: 'Esta requisição já foi processada.' });
      return;
    }
    const validationError = validateWithdrawalKycBody(withdrawal as Record<string, any>, body);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }
    const updated = await applyWithdrawalKycDetails({
      workspaceId: req.ctx!.workspaceId,
      withdrawal: withdrawal as Record<string, any>,
      body,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      auditAction: `Completou os dados do primeiro saque ${withdrawal.id} (aguarda pagamento)`,
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao guardar os dados do saque.');
  }
});

// Link público do primeiro saque (via do parceiro): gerar/revogar/consultar estado.
// O token bruto só é devolvido uma vez, na geração; a BD guarda apenas o hash.
app.post('/api/crm/commission-withdrawals/:id/kyc-link', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const withdrawalId = String(req.params.id || '');
    const [withdrawal] = await db
      .select()
      .from(commissionWithdrawals)
      .where(and(eq(commissionWithdrawals.id, withdrawalId), eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!withdrawal) {
      res.status(404).json({ error: 'Requisição de saque não encontrada.' });
      return;
    }
    if (withdrawal.status !== 'pendente') {
      res.status(409).json({ error: 'Esta requisição já foi processada.' });
      return;
    }
    const priorRows = await db
      .select()
      .from(commissionWithdrawals)
      .where(and(eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId), eq(commissionWithdrawals.partnerContactId, String(withdrawal.partnerContactId))));
    const hasIdentity = (priorRows as Array<Record<string, any>>).some((r) => String(r.biNumber || '').trim() !== '');
    if (hasIdentity) {
      res.status(409).json({ error: 'Este parceiro já tem os dados do primeiro saque completos. Não é necessário um link.' });
      return;
    }
    await revokeActiveWithdrawalKycLinks(withdrawal.id);
    const token = generateWithdrawalKycToken();
    const expiresAt = computeWithdrawalKycLinkExpiry();
    const [created] = await db
      .insert(withdrawalKycLinks)
      .values({
        workspaceId: req.ctx!.workspaceId,
        withdrawalId: withdrawal.id,
        partnerContactId: withdrawal.partnerContactId,
        tokenHash: hashWithdrawalKycToken(token),
        createdByMemberId: req.ctx!.member.id,
        expiresAt,
      })
      .returning();
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Gerou link público do primeiro saque ${withdrawal.id} (válido até ${expiresAt.toISOString().slice(0, 10)})`,
      entityType: 'commission_withdrawal',
      entityId: withdrawal.id,
    });
    res.status(201).json({
      token,
      path: `/primeiro-saque/${token}`,
      expiresAt: expiresAt.toISOString(),
      link: serializeWithdrawalKycLink(created as Record<string, any>),
    });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao gerar o link do primeiro saque.');
  }
});

app.get('/api/crm/commission-withdrawals/:id/kyc-link', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const withdrawalId = String(req.params.id || '');
    const [withdrawal] = await db
      .select()
      .from(commissionWithdrawals)
      .where(and(eq(commissionWithdrawals.id, withdrawalId), eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!withdrawal) {
      res.status(404).json({ error: 'Requisição de saque não encontrada.' });
      return;
    }
    const link = await loadLatestWithdrawalKycLink(withdrawal.id);
    res.json(serializeWithdrawalKycLink(link));
  } catch (error) {
    handleRouteError(res, error, 'Erro ao consultar o link do primeiro saque.');
  }
});

app.post('/api/crm/commission-withdrawals/:id/kyc-link/revoke', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const withdrawalId = String(req.params.id || '');
    const [withdrawal] = await db
      .select()
      .from(commissionWithdrawals)
      .where(and(eq(commissionWithdrawals.id, withdrawalId), eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!withdrawal) {
      res.status(404).json({ error: 'Requisição de saque não encontrada.' });
      return;
    }
    await revokeActiveWithdrawalKycLinks(withdrawal.id);
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Revogou o link público do primeiro saque ${withdrawal.id}`,
      entityType: 'commission_withdrawal',
      entityId: withdrawal.id,
    });
    const link = await loadLatestWithdrawalKycLink(withdrawal.id);
    res.json(serializeWithdrawalKycLink(link));
  } catch (error) {
    handleRouteError(res, error, 'Erro ao revogar o link do primeiro saque.');
  }
});

// Rotas públicas do link do primeiro saque — SEM requireAuth (o token é a credencial).
app.get('/api/public/withdrawal-kyc/:token', async (req: Request, res: Response) => {
  try {
    if (publicKycRateLimited(`kyc-link:${req.ip || 'unknown'}`)) {
      res.status(429).json({ error: PUBLIC_KYC_GENERIC_ERROR });
      return;
    }
    const loaded = await loadPublicWithdrawalKycLink(String(req.params.token || ''));
    if (!loaded) {
      res.status(404).json({ error: PUBLIC_KYC_GENERIC_ERROR });
      return;
    }
    const { link, withdrawal } = loaded;
    const [partner] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, String(withdrawal.partnerContactId)), eq(contacts.workspaceId, String(link.workspaceId))))
      .limit(1);
    const [workspaceRow] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, String(link.workspaceId)))
      .limit(1);
    const partnerRow = (partner ?? {}) as Record<string, any>;
    const pick = (withdrawalValue: unknown, contactValue: unknown) =>
      String(withdrawalValue || '').trim() || String(contactValue || '');
    const prefill = {
      fullNameIdentity: pick(withdrawal.fullNameIdentity, partnerRow.fullName),
      province: pick(withdrawal.province, partnerRow.province),
      municipality: pick(withdrawal.municipality, partnerRow.municipality),
      address: pick(withdrawal.address, partnerRow.address),
      phone: pick(withdrawal.phone, partnerRow.phone),
      whatsapp: pick(withdrawal.whatsapp, partnerRow.whatsapp || partnerRow.phone),
      email: pick(withdrawal.email, partnerRow.email),
      accountHolder: pick(withdrawal.accountHolder, pick(withdrawal.fullNameIdentity, partnerRow.fullName)),
    };
    res.json({
      partnerName: String(partnerRow.fullName || 'Parceiro'),
      amount: Number(withdrawal.amount) || 0,
      currency: String((workspaceRow as Record<string, any> | undefined)?.currency || 'AOA'),
      requestDate: (kycLinkDateIso(withdrawal.requestDate) || '').slice(0, 10),
      expiresAt: kycLinkDateIso(link.expiresAt),
      prefill,
    });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao carregar o formulário do primeiro saque.');
  }
});

app.put('/api/public/withdrawal-kyc/:token', async (req: Request, res: Response) => {
  try {
    if (publicKycRateLimited(`kyc-link:${req.ip || 'unknown'}`)) {
      res.status(429).json({ error: PUBLIC_KYC_GENERIC_ERROR });
      return;
    }
    const loaded = await loadPublicWithdrawalKycLink(String(req.params.token || ''));
    if (!loaded) {
      res.status(404).json({ error: PUBLIC_KYC_GENERIC_ERROR });
      return;
    }
    const { link, withdrawal } = loaded;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const validationError = validateWithdrawalKycBody(withdrawal, body);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }
    const actorMemberId = String(link.createdByMemberId || withdrawal.requestedByMemberId || '');
    await applyWithdrawalKycDetails({
      workspaceId: String(link.workspaceId),
      withdrawal,
      body,
      actorMemberId,
      actorEmail: 'Parceiro via link público',
      auditAction: `O parceiro completou os dados do primeiro saque ${withdrawal.id} via link público (aguarda pagamento)`,
    });
    await db
      .update(withdrawalKycLinks)
      .set({ consumedAt: new Date(), updatedAt: new Date() })
      .where(eq(withdrawalKycLinks.id, String(link.id)));
    const [partner] = await db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, String(withdrawal.partnerContactId)), eq(contacts.workspaceId, String(link.workspaceId))))
      .limit(1);
    const partnerName = String((partner as Record<string, any> | undefined)?.fullName || 'O parceiro');
    const recipientMemberIds = [...new Set([link.createdByMemberId, withdrawal.requestedByMemberId].filter(Boolean).map(String))];
    if (recipientMemberIds.length) {
      await recordNotification({
        workspaceId: String(link.workspaceId),
        title: 'Dados do primeiro saque recebidos',
        message: `${partnerName} completou os dados do primeiro saque pelo link público. Aguarda apenas o registo do pagamento.`,
        category: 'pagamento',
        linkModule: 'sales',
        linkRecordId: String(withdrawal.id),
        recipientMemberIds,
        dedupeKey: `kyc-link-submitted:${link.id}`,
      });
    }
    res.json({ ok: true, status: 'validada' });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao guardar os dados do saque.');
  }
});

app.put('/api/crm/commission-withdrawals/:id/confirm', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const withdrawalId = String(req.params.id || '');
    const paymentReference = strField(body, 'paymentReference');
    if (!paymentReference) {
      res.status(400).json({ error: 'Indique o código/referência do pagamento.' });
      return;
    }
    const [withdrawal] = await db
      .select()
      .from(commissionWithdrawals)
      .where(and(eq(commissionWithdrawals.id, withdrawalId), eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!withdrawal) {
      res.status(404).json({ error: 'Requisição de saque não encontrada.' });
      return;
    }
    if (withdrawal.status !== 'pendente' && withdrawal.status !== 'validada') {
      res.status(409).json({ error: 'Esta requisição já foi processada.' });
      return;
    }
    const paymentDate = dateFieldOrNull(body, 'paymentDate') || new Date().toISOString().slice(0, 10);
    const paymentMethod = strField(body, 'paymentMethod') || (withdrawal.payoutMethod === 'multicaixa_express' ? 'multicaixa' : 'transferencia');
    const associatedSaleIds = Array.isArray(body.associatedSaleIds)
      ? (body.associatedSaleIds as unknown[]).map((v) => String(v)).filter(Boolean).slice(0, 100)
      : [];
    const [payment] = await db
      .insert(commissionPayments)
      .values({
        workspaceId: req.ctx!.workspaceId,
        partnerContactId: withdrawal.partnerContactId,
        saleId: associatedSaleIds.length === 1 ? associatedSaleIds[0] : null,
        amount: String(Number(withdrawal.amount) || 0),
        paymentDate,
        method: paymentMethod,
        reference: paymentReference,
        notes: strField(body, 'notes') || `Saque ${withdrawal.id} confirmado${strField(body, 'paymentProofName') ? ` · Comprovativo: ${strField(body, 'paymentProofName').slice(0, 255)}` : ''}`,
        paidByMemberId: req.ctx!.member.id,
      })
      .returning();
    const proofDoc = await resolveWithdrawalDocument(
      [req.ctx!.workspaceId, String(withdrawal.partnerContactId), 'comprovativo'],
      strField(body, 'paymentProofDataUrl'),
      String(withdrawal.paymentProofPath || ''),
      String(withdrawal.paymentProofDataUrl || '')
    );
    const [updated] = await db
      .update(commissionWithdrawals)
      .set({
        status: 'paga',
        paymentDate,
        paymentReference,
        paymentMethod,
        paymentProofName: strField(body, 'paymentProofName').slice(0, 255),
        paymentProofDataUrl: proofDoc.dataUrlToStore,
        paymentProofPath: proofDoc.path,
        associatedSaleIds,
        confirmedByMemberId: req.ctx!.member.id,
        confirmedAt: new Date(),
        commissionPaymentId: payment.id,
        notes: strField(body, 'notes') || String(withdrawal.notes || ''),
        updatedAt: new Date(),
      })
      .where(eq(commissionWithdrawals.id, withdrawal.id))
      .returning();
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Confirmou pagamento do saque ${withdrawal.id} (${paymentReference})`,
      entityType: 'commission_withdrawal',
      entityId: withdrawal.id,
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao confirmar pagamento do saque.');
  }
});

app.put('/api/crm/commission-withdrawals/:id/cancel', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'sales.manage');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const withdrawalId = String(req.params.id || '');
    const [withdrawal] = await db
      .select()
      .from(commissionWithdrawals)
      .where(and(eq(commissionWithdrawals.id, withdrawalId), eq(commissionWithdrawals.workspaceId, req.ctx!.workspaceId)))
      .limit(1);
    if (!withdrawal) {
      res.status(404).json({ error: 'Requisição de saque não encontrada.' });
      return;
    }
    if (withdrawal.status !== 'pendente' && withdrawal.status !== 'validada') {
      res.status(409).json({ error: 'Esta requisição já foi processada.' });
      return;
    }
    const [updated] = await db
      .update(commissionWithdrawals)
      .set({
        status: 'cancelada',
        notes: strField(body, 'notes') || String(withdrawal.notes || ''),
        updatedAt: new Date(),
      })
      .where(eq(commissionWithdrawals.id, withdrawal.id))
      .returning();
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Cancelou requisição de saque ${withdrawal.id}`,
      entityType: 'commission_withdrawal',
      entityId: withdrawal.id,
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao cancelar requisição de saque.');
  }
});

app.get('/api/crm/notifications/settings', async (req: ScopedRequest, res: Response) => {
  try {
    const [preferences, subscriptions] = await Promise.all([
      db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, req.user!.id)),
      db.select().from(notificationPushSubscriptions).where(eq(notificationPushSubscriptions.userId, req.user!.id)),
    ]);
    res.json({
      preferences: NOTIFICATION_CATEGORIES.map((category) => {
        const saved = preferences.find((preference) => preference.category === category);
        return { category, pushEnabled: saved?.pushEnabled ?? false };
      }),
      hasPushSubscription: subscriptions.length > 0,
      vapidPublicKey: getVapidPublicKey(),
    });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao carregar definições de notificações.');
  }
});

app.put('/api/crm/notifications/preferences', async (req: ScopedRequest, res: Response) => {
  try {
    const category = String(req.body?.category || '') as NotificationCategory;
    if (!NOTIFICATION_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Categoria de notificação inválida.' });
      return;
    }
    const [preference] = await db.insert(notificationPreferences).values({
      userId: req.user!.id,
      category,
      pushEnabled: Boolean(req.body?.pushEnabled),
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: [notificationPreferences.userId, notificationPreferences.category],
      set: { pushEnabled: Boolean(req.body?.pushEnabled), updatedAt: new Date() },
    }).returning();
    res.json({ category, pushEnabled: preference?.pushEnabled ?? false });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao guardar preferência de notificação.');
  }
});

function isTrustedPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return host === 'fcm.googleapis.com'
      || host === 'web.push.apple.com'
      || host === 'push.apple.com'
      || host === 'notify.windows.com'
      || host === 'wns.windows.com'
      || host.endsWith('.push.services.mozilla.com');
  } catch {
    return false;
  }
}

app.post('/api/crm/notifications/push-subscriptions', async (req: ScopedRequest, res: Response) => {
  try {
    if (!getVapidPublicKey()) {
      res.status(503).json({ error: 'Web Push ainda não está configurado no servidor.' });
      return;
    }
    const endpoint = req.body?.endpoint;
    const p256dh = String(req.body?.keys?.p256dh || '');
    const authSecret = String(req.body?.keys?.auth || '');
    if (!isTrustedPushEndpoint(endpoint) || !p256dh || p256dh.length > 256 || !authSecret || authSecret.length > 256) {
      res.status(400).json({ error: 'Subscrição push inválida.' });
      return;
    }
    const [existing] = await db.select().from(notificationPushSubscriptions)
      .where(eq(notificationPushSubscriptions.endpoint, endpoint)).limit(1);
    if (existing && existing.userId !== req.user!.id) {
      res.status(409).json({ error: 'Esta subscrição push já pertence a outra conta.' });
      return;
    }
    await db.insert(notificationPushSubscriptions).values({
      userId: req.user!.id,
      endpoint,
      p256dh,
      authSecret,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 500),
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: notificationPushSubscriptions.endpoint,
      set: { p256dh, authSecret, userAgent: String(req.headers['user-agent'] || '').slice(0, 500), updatedAt: new Date() },
    });
    res.status(201).json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao guardar subscrição push.');
  }
});

app.delete('/api/crm/notifications/push-subscriptions', async (req: ScopedRequest, res: Response) => {
  try {
    const endpoint = String(req.body?.endpoint || '');
    if (!endpoint) {
      res.status(400).json({ error: 'Subscrição push inválida.' });
      return;
    }
    await db.delete(notificationPushSubscriptions).where(and(
      eq(notificationPushSubscriptions.userId, req.user!.id),
      eq(notificationPushSubscriptions.endpoint, endpoint),
    ));
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao remover subscrição push.');
  }
});

app.get('/api/crm/notifications', async (req: ScopedRequest, res: Response) => {
  try {
    const limit = Math.max(1, Math.min(50, Number.parseInt(String(req.query.limit || '20'), 10) || 20));
    const offset = Math.max(0, Math.min(10_000, Number.parseInt(String(req.query.offset || '0'), 10) || 0));
    const recipientFilter = and(eq(notifications.workspaceId, req.ctx!.workspaceId), eq(notifications.recipientUserId, req.user!.id));
    const [rows, unreadCount] = await Promise.all([
      db.select().from(notifications).where(recipientFilter)
        .orderBy([desc(notifications.createdAt), desc(notifications.id)]).limit(limit + 1).offset(offset),
      countRows(notifications, and(
        eq(notifications.workspaceId, req.ctx!.workspaceId),
        eq(notifications.recipientUserId, req.user!.id),
        eq(notifications.isRead, false),
      )),
    ]);
    const hasMore = rows.length > limit;
    res.json({
      items: rows.slice(0, limit).map((row) => ({
        id: row.id,
        workspaceId: row.workspaceId,
        recipientUserId: row.recipientUserId,
        dedupeKey: row.dedupeKey,
        title: row.title,
        message: row.message,
        category: row.category,
        linkModule: row.linkModule ?? 'dashboard',
        linkRecordId: row.linkRecordId ?? '',
        isRead: row.isRead,
        createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
      })),
      unreadCount,
      hasMore,
      offset,
    });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao carregar notificações.');
  }
});

app.put('/api/crm/notifications/:id/read', async (req: ScopedRequest, res: Response) => {
  try {
    const [updated] = await db.update(notifications).set({ isRead: true }).where(and(
      eq(notifications.id, String(req.params.id)),
      eq(notifications.workspaceId, req.ctx!.workspaceId),
      eq(notifications.recipientUserId, req.user!.id),
    )).returning();
    if (!updated) {
      res.status(404).json({ error: 'Notificação não encontrada.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao marcar notificação.');
  }
});

app.put('/api/crm/notifications/read-all', async (req: ScopedRequest, res: Response) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.workspaceId, req.ctx!.workspaceId), eq(notifications.recipientUserId, req.user!.id)));
    res.json({ ok: true });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao marcar notificações.');
  }
});

// Indicações e Atribuição Comercial
app.post('/api/crm/referrals', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'referrals.manage');
    const partnerContactId = String(req.body?.partnerContactId || '');
    const clientContactId = String(req.body?.clientContactId || '');
    if (!partnerContactId || !clientContactId) {
      res.status(400).json({ error: 'Parceiro indicador e cliente indicado são obrigatórios.' });
      return;
    }
    const workspaceContacts = await db.select().from(contacts).where(eq(contacts.workspaceId, req.ctx!.workspaceId));
    const partnerContactExists = workspaceContacts.some((contact) => contact.id === partnerContactId && !contact.archived);
    const clientContactExists = workspaceContacts.some((contact) => contact.id === clientContactId && !contact.archived);
    if (!partnerContactExists || !clientContactExists) {
      res.status(400).json({ error: 'Seleccione um parceiro e cliente activos deste espaço de trabalho.' });
      return;
    }
    const partnerRels = await db
      .select()
      .from(contactRelationships)
      .where(eq(contactRelationships.workspaceId, req.ctx!.workspaceId));
    const referralError = getPartnerReferralValidationError(partnerRels as ContactRelationship[], partnerContactId, clientContactId);
    if (referralError) {
      res.status(400).json({ error: referralError });
      return;
    }

    const [created] = await db
      .insert(referrals)
      .values({
        workspaceId: req.ctx!.workspaceId,
        partnerContactId,
        clientContactId,
        saleId: req.body?.saleId ? String(req.body.saleId) : null,
        ownerMemberId: req.body?.ownerMemberId ? String(req.body.ownerMemberId) : req.ctx!.member.id,
        referralDate: String(req.body?.referralDate || new Date().toISOString().slice(0, 10)),
        stageStatus: String(req.body?.stageStatus || 'indicado'),
        notes: String(req.body?.notes || ''),
      })
      .returning();

    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: `Registou indicação comercial (${created.stageStatus})`,
      entityType: 'referral',
      entityId: created.id,
    });
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao registar indicação.');
  }
});

app.put('/api/crm/referrals/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'referrals.manage');
    const [updated] = await db
      .update(referrals)
      .set({
        stageStatus: req.body?.stageStatus !== undefined ? String(req.body.stageStatus) : undefined,
        ownerMemberId:
          req.body?.ownerMemberId !== undefined
            ? req.body.ownerMemberId
              ? String(req.body.ownerMemberId)
              : null
            : undefined,
        saleId: req.body?.saleId !== undefined ? (req.body.saleId ? String(req.body.saleId) : null) : undefined,
        notes: req.body?.notes !== undefined ? String(req.body.notes) : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(referrals.id, String(req.params.id)), eq(referrals.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Indicação não encontrada.' });
      return;
    }
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar indicação.');
  }
});

app.delete('/api/crm/referrals/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'partners.manage');
    const [deleted] = await db
      .delete(referrals)
      .where(and(eq(referrals.id, String(req.params.id)), eq(referrals.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Indicação não encontrada.' });
      return;
    }
    res.json({ ok: true, id: deleted.id });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao remover indicação.');
  }
});

// Metas Individuais e Colectivas
app.post('/api/crm/goals', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'goals.manage');
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'O título da meta é obrigatório.' });
      return;
    }
    const [created] = await db
      .insert(goals)
      .values({
        workspaceId: req.ctx!.workspaceId,
        title,
        metricKey: String(req.body?.metricKey || 'vendas_concretizadas'),
        scope: String(req.body?.scope || 'individual'),
        ownerMemberId: req.body?.ownerMemberId ? String(req.body.ownerMemberId) : null,
        partnerContactId: req.body?.partnerContactId ? String(req.body.partnerContactId) : null,
        teamName: String(req.body?.teamName || ''),
        targetValue: String(Number(req.body?.targetValue) || 0),
        periodStart: String(req.body?.periodStart || new Date().toISOString().slice(0, 10)),
        periodEnd: String(req.body?.periodEnd || new Date().toISOString().slice(0, 10)),
        status: String(req.body?.status || 'activa'),
        notes: String(req.body?.notes || ''),
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao criar meta.');
  }
});

app.put('/api/crm/goals/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'goals.manage');
    const substantiveKeys = [
      'title', 'metricKey', 'scope', 'ownerMemberId', 'partnerContactId',
      'teamName', 'targetValue', 'periodStart', 'periodEnd',
    ];
    const hasSubstantiveChange = substantiveKeys.some((k) => req.body?.[k] !== undefined);
    const reason = String(req.body?.reason || '').trim();
    if (hasSubstantiveChange && !reason) {
      res.status(400).json({ error: 'É obrigatório indicar o motivo da alteração da meta.' });
      return;
    }
    const [updated] = await db
      .update(goals)
      .set({
        title: req.body?.title ? String(req.body.title).trim() : undefined,
        metricKey: req.body?.metricKey !== undefined ? String(req.body.metricKey) : undefined,
        scope: req.body?.scope !== undefined ? String(req.body.scope) : undefined,
        ownerMemberId:
          req.body?.ownerMemberId !== undefined
            ? req.body.ownerMemberId
              ? String(req.body.ownerMemberId)
              : null
            : undefined,
        partnerContactId:
          req.body?.partnerContactId !== undefined
            ? req.body.partnerContactId
              ? String(req.body.partnerContactId)
              : null
            : undefined,
        teamName: req.body?.teamName !== undefined ? String(req.body.teamName) : undefined,
        targetValue: req.body?.targetValue !== undefined ? String(Number(req.body.targetValue) || 0) : undefined,
        periodStart: req.body?.periodStart !== undefined ? String(req.body.periodStart) : undefined,
        periodEnd: req.body?.periodEnd !== undefined ? String(req.body.periodEnd) : undefined,
        status: req.body?.status !== undefined ? String(req.body.status) : undefined,
        notes: req.body?.notes !== undefined ? String(req.body.notes) : undefined,
        updatedAt: new Date(),
      })
      .where(and(eq(goals.id, String(req.params.id)), eq(goals.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Meta não encontrada.' });
      return;
    }
    await recordAuditLog({
      workspaceId: req.ctx!.workspaceId,
      actorMemberId: req.ctx!.member.id,
      actorEmail: req.ctx!.member.invitedEmail,
      action: 'Actualizou meta',
      entityType: 'goal',
      entityId: updated.id,
      details: { title: updated.title, reason: reason || undefined },
    });
    res.json(updated);
  } catch (error) {
    handleRouteError(res, error, 'Erro ao actualizar meta.');
  }
});

app.delete('/api/crm/goals/:id', async (req: ScopedRequest, res: Response) => {
  try {
    assertMemberPermission(req.ctx!.member, 'goals.manage');
    const [deleted] = await db
      .delete(goals)
      .where(and(eq(goals.id, String(req.params.id)), eq(goals.workspaceId, req.ctx!.workspaceId)))
      .returning();
    if (!deleted) {
      res.status(404).json({ error: 'Meta não encontrada.' });
      return;
    }
    res.json({ ok: true, id: deleted.id });
  } catch (error) {
    handleRouteError(res, error, 'Erro ao remover meta.');
  }
});

async function startServer() {
  const PORT = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      configLoader: 'native',
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SCI CRM Server listening on http://0.0.0.0:${PORT}`);
    startNotificationWorker();
  });
}

startServer().catch((err) => {
  console.error('Failed to start SCI server:', err);
  process.exit(1);
});
