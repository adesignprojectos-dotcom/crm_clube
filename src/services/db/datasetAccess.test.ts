import assert from 'node:assert/strict';
import test from 'node:test';
import { scopeDatasetForMember } from './datasetAccess';
import type { CRMDataset, WorkspaceMember } from '../../types/crm';

test('bootstrap omits collections without permissions and keeps only the current member for a non-manager', () => {
  const assistant: WorkspaceMember = {
    id: 'member-1',
    workspaceId: 'workspace-1',
    invitedEmail: 'assistant@example.test',
    fullName: 'Assistente',
    role: 'assistente',
    customPermissions: [],
    status: 'ativo',
  };
  const data = {
    workspace: { id: 'workspace-1' },
    currentMember: assistant,
    members: [assistant, { ...assistant, id: 'member-2', fullName: 'Outro membro' }],
    contacts: [{ id: 'contact-1' }],
    contactRelationships: [{ contactId: 'contact-1', relationshipType: 'parceiro' }],
    recommendations: [
      { id: 'rec-contact-visible', contextType: 'contact', contextId: 'contact-1' },
      { id: 'rec-contact-hidden', contextType: 'contact', contextId: 'contact-2' },
      { id: 'rec-task-visible', contextType: 'task', contextId: 'task-1' },
    ],
    referrals: [{ id: 'referral-1' }],
    goals: [],
    scripts: [],
    objections: [],
    communicationLogs: [],
    partnerDailyReports: [
      { id: 'report-own', memberId: assistant.id },
      { id: 'report-other', memberId: 'member-2' },
    ],
    attendanceRecords: [],
    products: [],
    tasks: [{ id: 'task-1' }],
    sales: [
      { id: 'sale-1', contactId: 'contact-1', referredByContactId: 'partner-1' },
      { id: 'sale-2', contactId: 'contact-2', referredByContactId: 'partner-1' },
    ],
    payments: [{ id: 'payment-1', saleId: 'sale-1' }, { id: 'payment-2', saleId: 'sale-2' }],
    notifications: [],
    auditLogs: [{ id: 'audit-1' }],
  } as unknown as CRMDataset;

  const scoped = scopeDatasetForMember(data, assistant);
  assert.deepEqual(scoped.members.map((member) => member.id), ['member-1']);
  assert.equal(scoped.contactRelationships.length, 0);
  assert.equal(scoped.referrals.length, 0);
  assert.equal(scoped.partnerDailyReports.length, 1);
  assert.equal(scoped.partnerDailyReports[0]?.id, 'report-own');
  assert.equal(scoped.auditLogs.length, 0);
  assert.equal(scoped.recommendations.map((recommendation) => recommendation.id).join(','), 'rec-contact-visible,rec-task-visible');
  assert.deepEqual(scoped.sales.map((sale) => sale.id), ['sale-1']);
  assert.equal(scoped.sales[0]?.referredByContactId, null);
  assert.deepEqual(scoped.payments.map((payment) => payment.id), ['payment-1']);
});
