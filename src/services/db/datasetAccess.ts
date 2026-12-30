import { hasPermission } from '../../lib/rbac';
import type { CRMDataset, PermissionKey, WorkspaceMember } from '../../types/crm';

/** Applies the workspace member's module permissions before the bootstrap reaches the browser. */
export function scopeDatasetForMember(dataset: CRMDataset, member: WorkspaceMember): CRMDataset {
  const can = (permission: PermissionKey) => hasPermission(member, permission);
  const canSeeTeam = can('team.view_results') || can('users.manage');
  const contacts = can('contacts.view') ? dataset.contacts : [];
  const contactIds = new Set(contacts.map((contact) => contact.id));
  const sales = can('sales.view')
    ? dataset.sales
        .filter((sale) => contactIds.has(sale.contactId))
        .map((sale) => can('partners.view') ? sale : { ...sale, referredByContactId: null })
    : [];
  const saleIds = new Set(sales.map((sale) => sale.id));
  const tasks = can('contacts.view') ? dataset.tasks : [];
  const taskIds = new Set(tasks.map((task) => task.id));

  return {
    ...dataset,
    members: canSeeTeam ? dataset.members : dataset.members.filter((candidate) => candidate.id === member.id),
    auditLogs: can('users.manage') ? dataset.auditLogs : [],
    contacts,
    contactRelationships: can('partners.view')
      ? dataset.contactRelationships.filter((relationship) => contactIds.has(relationship.contactId))
      : [],
    recommendations: can('intelligence.view')
      ? dataset.recommendations.filter((recommendation) => {
          if (recommendation.contextType === 'contact') return contactIds.has(recommendation.contextId);
          if (recommendation.contextType === 'task') return taskIds.has(recommendation.contextId);
          return canSeeTeam;
        })
      : [],
    referrals: can('referrals.manage') ? dataset.referrals : [],
    goals: can('goals.view') ? dataset.goals : [],
    scripts: can('intelligence.view') ? dataset.scripts : [],
    objections: can('intelligence.view') ? dataset.objections : [],
    communicationLogs: can('intelligence.view') ? dataset.communicationLogs : [],
    partnerDailyReports: dataset.partnerDailyReports.filter(
      (report) => can('partnerReports.review') || report.memberId === member.id
    ),
    attendanceRecords: can('attendance.view') ? dataset.attendanceRecords : [],
    products: can('sales.view') ? dataset.products : [],
    tasks,
    sales,
    payments: dataset.payments.filter((payment) => saleIds.has(payment.saleId)),
    commissionPayments: can('sales.view') || can('partners.view') ? dataset.commissionPayments : [],
    commissionWithdrawals: can('sales.view') || can('partners.view') ? (dataset.commissionWithdrawals ?? []) : [],
    notifications: dataset.notifications,
  };
}
