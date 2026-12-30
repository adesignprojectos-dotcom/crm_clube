import { and, db, desc, eq } from '../../db/index.ts';
import { queuePushDeliveries } from '../notifications/pushDelivery.ts';
import {
  auditLogs,
  commissionPayments,
  commissionWithdrawals,
  communicationLogs,
  partnerDailyReports,
  attendanceRecords,
  contactRelationships,
  contacts,
  goals,
  intelligenceRecommendations,
  notifications,
  objections,
  payments,
  products,
  referrals,
  saleItems,
  sales,
  scripts,
  tasks,
  users,
  workspaceMembers,
  workspaces,
} from '../../db/schema.ts';
import type { CRMDataset, PermissionKey, RoleType, WorkspaceMember } from '../../types/crm.ts';
import { hasPermission } from '../../lib/rbac.ts';

export async function getOrCreateUserAndWorkspace(params: {
  uid: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
}): Promise<{ userId: string; workspaceId: string; member: WorkspaceMember }> {
  try {
    const [userRow] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        fullName: params.fullName || 'Utilizador',
        avatarUrl: params.avatarUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          fullName: params.fullName || 'Utilizador',
          avatarUrl: params.avatarUrl ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();

    // Verificar se existe convite pendente por email ou filiação activa
    const existingMembership = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.userId, userRow.id))
      .limit(1);

    if (existingMembership[0]) {
      const m = existingMembership[0];
      return {
        userId: userRow.id,
        workspaceId: m.workspaceId,
        member: {
          id: m.id,
          workspaceId: m.workspaceId,
          userId: m.userId,
          invitedEmail: m.invitedEmail,
          fullName: m.fullName,
          role: m.role as RoleType,
          teamName: m.teamName ?? '',
          position: m.position ?? '',
          phone: m.phone ?? '',
          shiftId: m.shiftId ?? null,
          supervisorMemberId: m.supervisorMemberId ?? null,
          customPermissions: (m.customPermissions ?? []) as PermissionKey[],
          status: m.status as 'ativo' | 'convidado' | 'inativo',
        },
      };
    }

    const invitedMembership = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.invitedEmail, params.email.toLowerCase()))
      .limit(1);

    if (invitedMembership[0]) {
      const [activated] = await db
        .update(workspaceMembers)
        .set({
          userId: userRow.id,
          fullName: params.fullName || invitedMembership[0].fullName,
          status: 'ativo',
        })
        .where(eq(workspaceMembers.id, invitedMembership[0].id))
        .returning();

      return {
        userId: userRow.id,
        workspaceId: activated.workspaceId,
        member: {
          id: activated.id,
          workspaceId: activated.workspaceId,
          userId: activated.userId,
          invitedEmail: activated.invitedEmail,
          fullName: activated.fullName,
          role: activated.role as RoleType,
          teamName: activated.teamName ?? '',
          position: activated.position ?? '',
          phone: activated.phone ?? '',
          shiftId: activated.shiftId ?? null,
          supervisorMemberId: activated.supervisorMemberId ?? null,
          customPermissions: (activated.customPermissions ?? []) as PermissionKey[],
          status: activated.status as 'ativo' | 'convidado' | 'inativo',
        },
      };
    }

    // Criar workspace inicial limpo para novo proprietário (sem dados fictícios)
    const [ws] = await db
      .insert(workspaces)
      .values({
        name: 'Meu Negócio Comercial',
        sector: 'Serviços Empresariais',
        email: params.email,
        ownerId: userRow.id,
        businessAreas: ['Consultoria', 'Serviços Digitais'],
      })
      .returning();

    const [memberRow] = await db
      .insert(workspaceMembers)
      .values({
        workspaceId: ws.id,
        userId: userRow.id,
        invitedEmail: params.email.toLowerCase(),
        fullName: params.fullName || 'Proprietário',
        role: 'administrador',
        customPermissions: [],
        status: 'ativo',
      })
      .returning();

    return {
      userId: userRow.id,
      workspaceId: ws.id,
      member: {
        id: memberRow.id,
        workspaceId: memberRow.workspaceId,
        userId: memberRow.userId,
        invitedEmail: memberRow.invitedEmail,
        fullName: memberRow.fullName,
        role: memberRow.role as RoleType,
        teamName: memberRow.teamName ?? '',
        position: memberRow.position ?? '',
        phone: memberRow.phone ?? '',
        shiftId: memberRow.shiftId ?? null,
        supervisorMemberId: memberRow.supervisorMemberId ?? null,
        customPermissions: (memberRow.customPermissions ?? []) as PermissionKey[],
        status: memberRow.status as 'ativo' | 'convidado' | 'inativo',
      },
    };
  } catch (error) {
    console.error('Erro ao inicializar utilizador e workspace:', error);
    throw new Error('Falha ao aceder ao workspace na base de dados.', { cause: error });
  }
}

export function assertMemberPermission(member: WorkspaceMember, permission: PermissionKey): void {
  if (!hasPermission(member, permission)) {
    const err = new Error('Permissão insuficiente para esta operação.');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }
}

export async function recordAuditLog(params: {
  workspaceId: string;
  actorMemberId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      actorMemberId: params.actorMemberId,
      actorEmail: params.actorEmail,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? '',
      details: params.details ?? {},
    });
  } catch (error) {
    console.error('Erro ao registar auditoria:', error);
  }
}

export async function recordNotification(params: {
  workspaceId: string;
  title: string;
  message: string;
  category?: string;
  linkModule?: string;
  linkRecordId?: string;
  recipientMemberIds?: string[];
  dedupeKey?: string;
}): Promise<void> {
  try {
    const members = await db.select().from(workspaceMembers).where(eq(workspaceMembers.workspaceId, params.workspaceId));
    const allowedMemberIds = params.recipientMemberIds ? new Set(params.recipientMemberIds) : null;
    const recipientInternalUserIds = [...new Set(members
      .filter((member) => member.status === 'ativo' && member.userId && (!allowedMemberIds || allowedMemberIds.has(member.id)))
      .map((member) => member.userId as string))];
    const userRows = await Promise.all(recipientInternalUserIds.map(async (id) =>
      db.select().from(users).where(eq(users.id, id)).limit(1)
    ));
    const recipientUserIds = [...new Set(userRows.map((rows) => String(rows[0]?.uid ?? '')).filter((id) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)))];
    if (!recipientUserIds.length) return;

    const category = params.category ?? 'alerta';
    const dedupeKey = params.dedupeKey ?? `${category}:${Date.now()}:${Math.random().toString(36).slice(2, 9)}`;
    const inserted = await db.insert(notifications).values(recipientUserIds.map((recipientUserId) => ({
      workspaceId: params.workspaceId,
      recipientUserId,
      dedupeKey,
      title: params.title,
      message: params.message,
      category,
      linkModule: params.linkModule ?? 'dashboard',
      linkRecordId: params.linkRecordId ?? '',
      isRead: false,
    }))).onConflictDoNothing({
      target: [notifications.workspaceId, notifications.recipientUserId, notifications.dedupeKey],
    }).returning();
    await queuePushDeliveries(inserted as Array<Partial<import('../../types/crm.ts').NotificationItem> & { id: string }>);
  } catch (error) {
    console.error('Erro ao criar notificação:', error);
  }
}

export async function loadFullWorkspaceDataset(workspaceId: string, currentMember: WorkspaceMember, authUserId: string): Promise<CRMDataset> {
  try {
    const [
      wsRows,
      memberRows,
      contactRows,
      relationshipRows,
      recRows,
      referralRows,
      goalRows,
      scriptRows,
      objectionRows,
      logRows,
      dailyReportRows,
      attendanceRows,
      productRows,
      taskRows,
      saleRows,
      saleItemRows,
      paymentRows,
      commissionPaymentRows,
      notifRows,
      auditRows,
    ] = await Promise.all([
      db.select().from(workspaces).where(eq(workspaces.id, workspaceId)).limit(1),
      db.select().from(workspaceMembers).where(eq(workspaceMembers.workspaceId, workspaceId)),
      db.select().from(contacts).where(eq(contacts.workspaceId, workspaceId)).orderBy(desc(contacts.createdAt)),
      db.select().from(contactRelationships).where(eq(contactRelationships.workspaceId, workspaceId)).orderBy(desc(contactRelationships.createdAt)),
      db.select().from(intelligenceRecommendations).where(eq(intelligenceRecommendations.workspaceId, workspaceId)).orderBy(desc(intelligenceRecommendations.createdAt)),
      db.select().from(referrals).where(eq(referrals.workspaceId, workspaceId)).orderBy(desc(referrals.createdAt)),
      db.select().from(goals).where(eq(goals.workspaceId, workspaceId)).orderBy(desc(goals.createdAt)),
      db.select().from(scripts).where(eq(scripts.workspaceId, workspaceId)).orderBy(desc(scripts.createdAt)),
      db.select().from(objections).where(eq(objections.workspaceId, workspaceId)).orderBy(desc(objections.createdAt)),
      db.select().from(communicationLogs).where(eq(communicationLogs.workspaceId, workspaceId)).orderBy(desc(communicationLogs.occurredAt)),
      db.select().from(partnerDailyReports).where(eq(partnerDailyReports.workspaceId, workspaceId)).orderBy(desc(partnerDailyReports.workDate)),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.workspaceId, workspaceId)).orderBy(desc(attendanceRecords.workDate)),
      db.select().from(products).where(eq(products.workspaceId, workspaceId)).orderBy(desc(products.createdAt)),
      db.select().from(tasks).where(eq(tasks.workspaceId, workspaceId)).orderBy(desc(tasks.createdAt)),
      db.select().from(sales).where(eq(sales.workspaceId, workspaceId)).orderBy(desc(sales.createdAt)),
      db.select().from(saleItems).where(eq(saleItems.workspaceId, workspaceId)),
      db.select().from(payments).where(eq(payments.workspaceId, workspaceId)).orderBy(desc(payments.createdAt)),
      db.select().from(commissionPayments).where(eq(commissionPayments.workspaceId, workspaceId)).orderBy(desc(commissionPayments.createdAt)),
      db.select().from(notifications)
        .where(and(eq(notifications.workspaceId, workspaceId), eq(notifications.recipientUserId, authUserId)))
        .orderBy([desc(notifications.createdAt), desc(notifications.id)]).limit(20),
      db.select().from(auditLogs).where(eq(auditLogs.workspaceId, workspaceId)).orderBy(desc(auditLogs.createdAt)).limit(50),
    ]);

    // Saques: tolera ambientes onde a tabela ainda não foi criada (migração por aplicar).
    let commissionWithdrawalRows: Array<Record<string, any>> = [];
    try {
      commissionWithdrawalRows = await db
        .select()
        .from(commissionWithdrawals)
        .where(eq(commissionWithdrawals.workspaceId, workspaceId))
        .orderBy(desc(commissionWithdrawals.createdAt));
    } catch {
      commissionWithdrawalRows = [];
    }

    const ws = wsRows[0];
    const visibleAttendanceMemberIds = new Set([currentMember.id]);
    if (currentMember.role === 'administrador') {
      memberRows.forEach((member) => visibleAttendanceMemberIds.add(member.id));
    } else if (hasPermission(currentMember, 'team.view_results')) {
      let changed = true;
      while (changed) {
        changed = false;
        memberRows.forEach((member) => {
          if (member.supervisorMemberId && visibleAttendanceMemberIds.has(member.supervisorMemberId) && !visibleAttendanceMemberIds.has(member.id)) {
            visibleAttendanceMemberIds.add(member.id);
            changed = true;
          }
        });
      }
    }
    if (!ws) throw new Error('Workspace não encontrado.');

    const dataset: CRMDataset = {
      workspace: {
        id: ws.id,
        name: ws.name,
        sector: ws.sector,
        description: ws.description ?? '',
        location: ws.location ?? '',
        currency: ws.currency,
        timezone: ws.timezone ?? 'Africa/Luanda',
        phone: ws.phone ?? '',
        email: ws.email ?? '',
        website: ws.website ?? '',
        businessAreas: ws.businessAreas ?? [],
        targetAudienceConfig: ws.targetAudienceConfig,
        strategyConfig: {
          ...(ws.strategyConfig ?? {}),
          attendanceSchedule: ws.strategyConfig?.attendanceSchedule ?? { startTime: '08:00', lunchStartTime: '12:00', lunchEndTime: '13:00', endTime: '17:00', workDays: [1, 2, 3, 4, 5] },
        },
        createdAt: ws.createdAt.toISOString(),
      },
      currentMember,
      members: memberRows.map((m) => ({
        id: m.id,
        workspaceId: m.workspaceId,
        userId: m.userId,
        invitedEmail: m.invitedEmail,
        fullName: m.fullName,
        role: m.role as RoleType,
        teamName: m.teamName ?? '',
        position: m.position ?? '',
        phone: m.phone ?? '',
        shiftId: m.shiftId ?? null,
        supervisorMemberId: m.supervisorMemberId ?? null,
        customPermissions: (m.customPermissions ?? []) as PermissionKey[],
        status: m.status as 'ativo' | 'convidado' | 'inativo',
        createdAt: m.createdAt.toISOString(),
      })),
      contacts: contactRows.map((c) => ({
        id: c.id,
        workspaceId: c.workspaceId,
        fullName: c.fullName,
        phone: c.phone ?? '',
        whatsapp: c.whatsapp ?? '',
        email: c.email ?? '',
        address: c.address ?? '',
        province: c.province ?? '',
        municipality: c.municipality ?? '',
        country: c.country ?? 'Angola',
        profession: c.profession ?? '',
        jobTitle: c.jobTitle ?? '',
        sector: c.sector ?? '',
        source: c.source ?? '',
        interests: c.interests ?? [],
        notes: c.notes ?? '',
        nextAction: c.nextAction ?? '',
        tags: c.tags ?? [],
        ownerMemberId: c.ownerMemberId,
        archived: c.archived,
        lastInteractionAt: c.lastInteractionAt ? c.lastInteractionAt.toISOString() : null,
        createdAt: c.createdAt.toISOString(),
      })),
      contactRelationships: relationshipRows.map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        contactId: r.contactId,
        companyId: r.companyId,
        relationshipType: r.relationshipType,
        status: r.status,
        source: r.source ?? '',
        ownerMemberId: r.ownerMemberId,
        nextAction: r.nextAction ?? '',
        notes: r.notes ?? '',
        joinedAt: r.joinedAt ?? '',
        activatedAt: r.activatedAt ?? '',
        trainingCompleted: r.trainingCompleted,
        trainingNotes: r.trainingNotes ?? '',
        journeyStage: r.journeyStage ?? (r.relationshipType === 'parceiro' ? 'validar_migracao' : 'cadastrar'),
        registrationValidated: Boolean(r.registrationValidated),
        integrationCompleted: Boolean(r.integrationCompleted),
        preparationCompleted: Boolean(r.preparationCompleted),
        createdAt: r.createdAt.toISOString(),
      })),
      recommendations: recRows.map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        recType: r.recType,
        contextType: r.contextType as CRMDataset['recommendations'][number]['contextType'],
        contextId: r.contextId,
        title: r.title,
        reason: r.reason,
        supportingData: r.supportingData ?? {},
        suggestedAction: r.suggestedAction,
        priority: r.priority as 'alta' | 'media' | 'baixa',
        status: r.status as 'pendente' | 'aplicada' | 'ignorada',
        outcome: (r.outcome ?? null) as CRMDataset['recommendations'][number]['outcome'],
        outcomeNotes: r.outcomeNotes ?? '',
        createdAt: r.createdAt.toISOString(),
        resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      })),
      referrals: referralRows.map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        partnerContactId: r.partnerContactId,
        clientContactId: r.clientContactId,
        saleId: r.saleId,
        ownerMemberId: r.ownerMemberId,
        referralDate: r.referralDate,
        stageStatus: r.stageStatus as CRMDataset['referrals'][number]['stageStatus'],
        notes: r.notes ?? '',
        createdAt: r.createdAt.toISOString(),
      })),
      goals: goalRows.map((g) => ({
        id: g.id,
        workspaceId: g.workspaceId,
        title: g.title,
        metricKey: g.metricKey as CRMDataset['goals'][number]['metricKey'],
        scope: g.scope as CRMDataset['goals'][number]['scope'],
        ownerMemberId: g.ownerMemberId,
        partnerContactId: g.partnerContactId,
        teamName: g.teamName ?? '',
        targetValue: Number(g.targetValue) || 0,
        periodStart: g.periodStart,
        periodEnd: g.periodEnd,
        status: g.status as CRMDataset['goals'][number]['status'],
        notes: g.notes ?? '',
        createdAt: g.createdAt.toISOString(),
      })),
      scripts: scriptRows.map((s) => ({
        id: s.id,
        workspaceId: s.workspaceId,
        title: s.title,
        category: s.category,
        objective: s.objective ?? '',
        channel: s.channel ?? 'WhatsApp',
        usageContext: s.usageContext ?? '',
        message: s.message,
        argumentsList: s.argumentsList ?? [],
        recommendedNextStep: s.recommendedNextStep ?? '',
        version: s.version,
        usageCount: s.usageCount,
        successCount: s.successCount,
        archived: s.archived,
        createdAt: s.createdAt.toISOString(),
      })),
      objections: objectionRows.map((o) => ({
        id: o.id,
        workspaceId: o.workspaceId,
        category: o.category,
        description: o.description,
        possibleReason: o.possibleReason ?? '',
        diagnosticQuestions: o.diagnosticQuestions ?? [],
        recommendedResponse: o.recommendedResponse,
        argumentsList: o.argumentsList ?? [],
        nextStep: o.nextStep ?? '',
        productId: o.productId,
        stageName: o.stageName ?? '',
        usageCount: o.usageCount,
        successCount: o.successCount,
        createdAt: o.createdAt.toISOString(),
      })),
      communicationLogs: logRows.map((l) => ({
        id: l.id,
        workspaceId: l.workspaceId,
        contactId: l.contactId,
        relationshipId: l.relationshipId,
        referralId: l.referralId,
        scriptId: l.scriptId,
        channel: l.channel,
        direction: l.direction as 'saida' | 'entrada',
        subject: l.subject ?? '',
        summary: l.summary,
        approach: l.approach ?? '',
        responseAt: l.responseAt ? new Date(l.responseAt).toISOString() : null,
        nextSteps: l.nextSteps ?? '',
        memberId: l.memberId ?? null,
        dailyReportId: l.dailyReportId ?? null,
        outcome: l.outcome as CRMDataset['communicationLogs'][number]['outcome'],
        occurredAt: l.occurredAt.toISOString(),
      })),
      partnerDailyReports: dailyReportRows
        .filter((r) => r.memberId === currentMember.id || hasPermission(currentMember, 'reports.view'))
        .map((r) => ({
          id: r.id,
          workspaceId: r.workspaceId,
          memberId: r.memberId,
          workDate: String(r.workDate).slice(0, 10),
          status: r.status as CRMDataset['partnerDailyReports'][number]['status'],
          submittedAt: new Date(r.submittedAt).toISOString(),
          reviewedAt: r.reviewedAt ? new Date(r.reviewedAt).toISOString() : null,
          reviewedByMemberId: r.reviewedByMemberId ?? null,
          reviewNote: r.reviewNote ?? '',
        })),
      attendanceRecords: attendanceRows
        .filter((r) => visibleAttendanceMemberIds.has(r.memberId))
        .map((r) => ({
          id: r.id,
          workspaceId: r.workspaceId,
          memberId: r.memberId,
          workDate: String(r.workDate).slice(0, 10),
          startedAt: new Date(r.startedAt).toISOString(),
          lunchStartedAt: r.lunchStartedAt ? new Date(r.lunchStartedAt).toISOString() : null,
          lunchEndedAt: r.lunchEndedAt ? new Date(r.lunchEndedAt).toISOString() : null,
          endedAt: r.endedAt ? new Date(r.endedAt).toISOString() : null,
          createdAt: new Date(r.createdAt).toISOString(),
        })),
      products: productRows.map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        name: p.name,
        code: p.code ?? '',
        category: p.category ?? 'Geral',
        businessArea: p.businessArea ?? '',
        itemType: p.itemType as 'produto' | 'servico',
        description: p.description ?? '',
        price: Number(p.price) || 0,
        cost: Number(p.cost) || 0,
        currency: p.currency,
        status: p.status as 'activo' | 'inactivo',
        commercialConditions: p.commercialConditions ?? '',
        createdAt: p.createdAt.toISOString(),
      })),
      tasks: taskRows.map((t) => ({
        id: t.id,
        workspaceId: t.workspaceId,
        title: t.title,
        description: t.description ?? '',
        taskType: t.taskType as CRMDataset['tasks'][number]['taskType'],
        dueDate: t.dueDate,
        dueTime: t.dueTime ?? '09:00',
        priority: t.priority as CRMDataset['tasks'][number]['priority'],
        status: t.status as CRMDataset['tasks'][number]['status'],
        ownerMemberId: t.ownerMemberId,
        contactId: t.contactId,
        relationshipId: t.relationshipId,
        referralId: t.referralId,
        completedAt: t.completedAt ? t.completedAt.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
      })),
      sales: saleRows.map((s) => ({
        id: s.id,
        workspaceId: s.workspaceId,
        saleNumber: s.saleNumber,
        contactId: s.contactId,
        referredByContactId: s.referredByContactId,
        grossAmount: Number(s.grossAmount) || 0,
        discountAmount: Number(s.discountAmount) || 0,
        finalAmount: Number(s.finalAmount) || 0,
        paidAmount: Number(s.paidAmount) || 0,
        currency: s.currency,
        saleDate: s.saleDate,
        ownerMemberId: s.ownerMemberId,
        status: s.status as CRMDataset['sales'][number]['status'],
        notes: s.notes ?? '',
        items: saleItemRows
          .filter((i) => i.saleId === s.id)
          .map((i) => ({
            id: i.id,
            productId: i.productId,
            description: i.description,
            quantity: Number(i.quantity) || 1,
            unitPrice: Number(i.unitPrice) || 0,
            totalPrice: Number(i.totalPrice) || 0,
          })),
        createdAt: s.createdAt.toISOString(),
      })),
      payments: paymentRows.map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        saleId: p.saleId,
        amount: Number(p.amount) || 0,
        paymentDate: p.paymentDate,
        method: p.method as CRMDataset['payments'][number]['method'],
        reference: p.reference ?? '',
        notes: p.notes ?? '',
        createdAt: p.createdAt.toISOString(),
      })),
      commissionPayments: commissionPaymentRows.map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        partnerContactId: p.partnerContactId,
        saleId: p.saleId ?? null,
        amount: Number(p.amount) || 0,
        paymentDate: p.paymentDate,
        method: p.method as CRMDataset['commissionPayments'][number]['method'],
        reference: p.reference ?? '',
        notes: p.notes ?? '',
        paidByMemberId: p.paidByMemberId ?? null,
        createdAt: p.createdAt.toISOString(),
      })),
      commissionWithdrawals: commissionWithdrawalRows.map((p) => ({
        id: p.id,
        workspaceId: p.workspaceId,
        partnerContactId: p.partnerContactId,
        amount: Number(p.amount) || 0,
        availableBalanceAtRequest: Number(p.availableBalanceAtRequest) || 0,
        status: p.status as CRMDataset['commissionWithdrawals'][number]['status'],
        isFirstWithdrawal: Boolean(p.isFirstWithdrawal),
        requestDate: String(p.requestDate || '').slice(0, 10),
        requestedByMemberId: p.requestedByMemberId ?? null,
        fullNameIdentity: p.fullNameIdentity ?? '',
        birthDate: String(p.birthDate || '').slice(0, 10),
        biNumber: p.biNumber ?? '',
        biIssueDate: String(p.biIssueDate || '').slice(0, 10),
        biExpiryDate: String(p.biExpiryDate || '').slice(0, 10),
        province: p.province ?? '',
        municipality: p.municipality ?? '',
        address: p.address ?? '',
        phone: p.phone ?? '',
        whatsapp: p.whatsapp ?? '',
        email: p.email ?? '',
        payoutMethod: p.payoutMethod as CRMDataset['commissionWithdrawals'][number]['payoutMethod'],
        accountHolder: p.accountHolder ?? '',
        bankName: p.bankName ?? '',
        accountNumber: p.accountNumber ?? '',
        iban: p.iban ?? '',
        multicaixaPhone: p.multicaixaPhone ?? '',
        partnerPhotoName: p.partnerPhotoName ?? '',
        partnerPhotoPath: p.partnerPhotoPath ?? '',
        partnerPhotoDataUrl: p.partnerPhotoDataUrl ?? '',
        biDocumentName: p.biDocumentName ?? '',
        biDocumentDataUrl: p.biDocumentDataUrl ?? '',
        biDocumentPath: p.biDocumentPath ?? '',
        truthConfirmed: Boolean(p.truthConfirmed),
        termsAccepted: Boolean(p.termsAccepted),
        paymentDate: String(p.paymentDate || '').slice(0, 10),
        paymentReference: p.paymentReference ?? '',
        paymentMethod: (p.paymentMethod || 'transferencia') as CRMDataset['commissionWithdrawals'][number]['paymentMethod'],
        paymentProofName: p.paymentProofName ?? '',
        paymentProofDataUrl: p.paymentProofDataUrl ?? '',
        paymentProofPath: p.paymentProofPath ?? '',
        associatedSaleIds: Array.isArray(p.associatedSaleIds) ? p.associatedSaleIds.map(String) : [],
        confirmedByMemberId: p.confirmedByMemberId ?? null,
        confirmedAt: p.confirmedAt ? new Date(p.confirmedAt).toISOString() : '',
        commissionPaymentId: p.commissionPaymentId ?? null,
        notes: p.notes ?? '',
        createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString(),
      })),
      notifications: notifRows.map((n) => ({
        id: n.id,
        workspaceId: n.workspaceId,
        title: n.title,
        message: n.message,
        category: n.category,
        linkModule: n.linkModule ?? 'dashboard',
        linkRecordId: n.linkRecordId ?? '',
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
        recipientUserId: n.recipientUserId ?? null,
        dedupeKey: n.dedupeKey ?? null,
      })),
      auditLogs: auditRows.map((a) => ({
        id: a.id,
        workspaceId: a.workspaceId,
        actorEmail: a.actorEmail,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId ?? '',
        details: a.details ?? {},
        createdAt: a.createdAt.toISOString(),
      })),
    };

    // Documentos no bucket privado: expõe URLs assinadas temporárias nos campos
    // *_data_url para visualização no browser (fallback: data_url inline antigo).
    try {
      const storageUrl = (process.env['SUPABASE_URL'] || process.env['VITE_SUPABASE_URL'] || '').replace(/\/$/, '');
      const serviceKey = process.env['SUPABASE_SERVICE_ROLE_KEY'];
      const paths = [...new Set(dataset.commissionWithdrawals.flatMap((w) =>
        [w.biDocumentPath, w.paymentProofPath, w.partnerPhotoPath].filter(Boolean)
      ))];
      if (storageUrl && serviceKey && paths.length > 0) {
        const res = await fetch(`${storageUrl}/storage/v1/object/sign/commission-documents`, {
          method: 'POST',
          headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ paths, expiresIn: 3600 }),
        });
        if (res.ok) {
          const signed = (await res.json()) as Array<{ path: string; signedURL: string }>;
          const byPath = new Map(signed.map((s) => [s.path, s.signedURL.startsWith('http') ? s.signedURL : `${storageUrl}${s.signedURL}`]));
          for (const w of dataset.commissionWithdrawals) {
            if (w.biDocumentPath && byPath.has(w.biDocumentPath)) w.biDocumentDataUrl = byPath.get(w.biDocumentPath) as string;
            if (w.paymentProofPath && byPath.has(w.paymentProofPath)) w.paymentProofDataUrl = byPath.get(w.paymentProofPath) as string;
            if (w.partnerPhotoPath && byPath.has(w.partnerPhotoPath)) w.partnerPhotoDataUrl = byPath.get(w.partnerPhotoPath) as string;
          }
        }
      }
    } catch {
      // Mantém os data_url inline existentes.
    }

    return dataset;
  } catch (error) {
    console.error('Erro ao carregar dataset do workspace:', error);
    throw new Error('Não foi possível carregar os dados comerciais.', { cause: error });
  }
}

export async function verifyWorkspaceOwnership(tableWhere: ReturnType<typeof and>, entityName: string) {
  if (!tableWhere) throw new Error(`Registo de ${entityName} inválido.`);
}
