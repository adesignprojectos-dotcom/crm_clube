import assert from 'node:assert/strict';
import test from 'node:test';
import { getModuleFromPathname } from './crm';

test('module URLs resolve valid paths and reject unknown paths', () => {
  assert.equal(getModuleFromPathname('/'), 'dashboard');
  assert.equal(getModuleFromPathname('/contacts'), 'contacts');
  assert.equal(getModuleFromPathname('/recommendations/'), 'recommendations');
  assert.equal(getModuleFromPathname('/unknown'), null);
  assert.equal(getModuleFromPathname('/contacts/extra'), null);
});
