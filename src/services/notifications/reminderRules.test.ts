import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyTaskReminderPhase } from './reminderRules';

test('task reminder has a single phase across the deadline and grace window', () => {
  assert.equal(classifyTaskReminderPhase(10_000, 9_999), 'future');
  assert.equal(classifyTaskReminderPhase(10_000, 70_000), 'due');
  assert.equal(classifyTaskReminderPhase(10_000, 70_001), 'overdue');
});
