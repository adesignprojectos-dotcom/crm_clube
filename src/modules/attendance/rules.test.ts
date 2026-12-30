import assert from 'node:assert/strict';
import test from 'node:test';
import type { AttendanceRecord } from '../../types/crm';
import { nextAttendanceAction, workedMilliseconds } from './rules';

const base: AttendanceRecord = {
  id: 'att-1', workspaceId: 'ws-1', memberId: 'member-1', workDate: '2026-12-14',
  startedAt: '2026-12-14T08:00:00.000Z', lunchStartedAt: '2026-12-14T12:00:00.000Z',
  lunchEndedAt: '2026-12-14T13:00:00.000Z', endedAt: '2026-12-14T17:00:00.000Z',
  createdAt: '2026-12-14T08:00:00.000Z',
};

test('calcula o tempo trabalhado descontando o almoço', () => {
  assert.equal(workedMilliseconds(base), 8 * 60 * 60 * 1000);
});

test('desconta o intervalo de almoço que ainda está em curso', () => {
  const record = { ...base, lunchEndedAt: null, endedAt: null };
  assert.equal(workedMilliseconds(record, Date.parse('2026-12-14T12:30:00.000Z')), 4 * 60 * 60 * 1000);
});

test('avança pelas marcações de entrada, almoço, regresso e saída', () => {
  assert.equal(nextAttendanceAction(), 'iniciar');
  assert.equal(nextAttendanceAction({ ...base, lunchStartedAt: null, lunchEndedAt: null, endedAt: null }), 'almoco');
  assert.equal(nextAttendanceAction({ ...base, lunchEndedAt: null, endedAt: null }), 'regresso');
  assert.equal(nextAttendanceAction({ ...base, endedAt: null }), 'saida');
  assert.equal(nextAttendanceAction(base), null);
});
