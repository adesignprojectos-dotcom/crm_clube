import assert from 'node:assert/strict';
import test from 'node:test';
import { hasPermission, isMemberStatus, isPermissionKey, isRoleType, wouldRemoveLastActiveAdministrator } from './rbac';

test('RBAC validates known keys and protects the last active administrator', () => {
  assert.equal(isPermissionKey('sales.view'), true);
  assert.equal(isPermissionKey('admin.super'), false);
  assert.equal(isRoleType('assistente'), true);
  assert.equal(isRoleType('root'), false);
  assert.equal(isMemberStatus('ativo'), true);
  assert.equal(isMemberStatus('deleted'), false);
  assert.equal(hasPermission({ role: 'assistente', customPermissions: [], status: 'ativo' }, 'partners.view'), false);
  assert.equal(wouldRemoveLastActiveAdministrator({
    activeAdministratorCount: 1,
    targetIsActiveAdministrator: true,
    nextRole: 'vendedor',
    nextStatus: 'ativo',
  }), true);
  assert.equal(wouldRemoveLastActiveAdministrator({
    activeAdministratorCount: 2,
    targetIsActiveAdministrator: true,
    nextRole: 'vendedor',
    nextStatus: 'ativo',
  }), false);
});
