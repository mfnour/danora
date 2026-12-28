import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUserServiceDesk } from './serverUsage';

test('buildUserServiceDesk returns safe scoped defaults, active plans, and enabled gateways for a user', () => {
  const desk = buildUserServiceDesk('nonexistent-unit-test-user');

  assert.equal(desk.usage.todayTokens, 0);
  assert.equal(desk.usage.todayRequests, 0);
  assert.equal(desk.usage.allTimeTokens, 0);
  assert.equal(desk.usage.last7Days.length, 7);
  assert.ok(desk.usage.tokenLimit >= 1000);
  assert.ok(desk.usage.requestLimit >= 1);

  assert.equal(desk.financial.totalPaidToman, 0);
  assert.equal(desk.financial.pendingAmountToman, 0);
  assert.deepEqual(desk.financial.purchases, []);

  assert.ok(Array.isArray(desk.availablePlans));
  assert.ok(desk.availablePlans.every((p) => p.active));
  assert.ok(Array.isArray(desk.enabledGateways));
  assert.equal(desk.operational.activeSessionsCount, 0);
});
