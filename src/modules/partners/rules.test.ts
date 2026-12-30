import assert from 'node:assert/strict';
import test from 'node:test';
import type { ContactRelationship, Sale } from '../../types/crm';
import { calculatePartnerCommissions, getPartnerReferralValidationError, isPartnerActive, isPartnerReadyForActivation } from './rules';
import { computeWithdrawalKycLinkExpiry, generateWithdrawalKycToken, hashWithdrawalKycToken, isWithdrawalKycLinkUsable, WITHDRAWAL_KYC_LINK_TTL_MS, withdrawalKycTokenMatches } from './kycLink';

test('activation requires validation and all onboarding milestones', () => {
  const ready = {
    registrationValidated: true,
    integrationCompleted: true,
    preparationCompleted: true,
    trainingCompleted: true,
  };
  assert.equal(isPartnerReadyForActivation(ready), true);
  assert.equal(isPartnerReadyForActivation({ ...ready, preparationCompleted: false }), false);
});

test('any registered partner can originate referrals regardless of activation status', () => {
  const relationships = [
    { contactId: 'active', relationshipType: 'parceiro', status: 'activo' },
    { contactId: 'candidate', relationshipType: 'potencial_parceiro', status: 'registado' },
    { contactId: 'paused', relationshipType: 'parceiro', status: 'suspenso' },
  ] as ContactRelationship[];
  assert.equal(isPartnerActive(relationships, 'active'), true);
  assert.equal(isPartnerActive(relationships, 'candidate'), false);
  assert.equal(isPartnerActive(relationships, 'paused'), false);
  assert.equal(getPartnerReferralValidationError(relationships, 'candidate', 'client'), 'A indicação só pode ser registada por um parceiro.');
  assert.equal(getPartnerReferralValidationError(relationships, 'active', 'active'), 'O parceiro não pode indicar a si próprio.');
  assert.equal(getPartnerReferralValidationError(relationships, 'paused', 'client'), null);
  assert.equal(getPartnerReferralValidationError(relationships, 'active', 'client'), null);
});

test('withdrawal kyc link tokens are random, hashed and single-use within 7 days', () => {
  const tokenA = generateWithdrawalKycToken();
  const tokenB = generateWithdrawalKycToken();
  assert.notEqual(tokenA, tokenB);
  assert.equal(tokenA.length >= 43, true);
  assert.equal(hashWithdrawalKycToken(tokenA), hashWithdrawalKycToken(tokenA));
  assert.notEqual(hashWithdrawalKycToken(tokenA), hashWithdrawalKycToken(tokenB));
  assert.equal(withdrawalKycTokenMatches(tokenA, hashWithdrawalKycToken(tokenA)), true);
  assert.equal(withdrawalKycTokenMatches(tokenB, hashWithdrawalKycToken(tokenA)), false);
  assert.equal(withdrawalKycTokenMatches(tokenA, ''), false);

  const now = new Date('2026-12-28T12:00:00.000Z');
  const expiresAt = computeWithdrawalKycLinkExpiry(now);
  assert.equal(expiresAt.getTime() - now.getTime(), WITHDRAWAL_KYC_LINK_TTL_MS);
  assert.equal(isWithdrawalKycLinkUsable({ expiresAt }, now), true);
  assert.equal(isWithdrawalKycLinkUsable({ expiresAt: now.toISOString() }, now), false);
  assert.equal(isWithdrawalKycLinkUsable({ expiresAt, consumedAt: now.toISOString() }, now), false);
  assert.equal(isWithdrawalKycLinkUsable({ expiresAt, revokedAt: now.toISOString() }, now), false);
});

test('commission is 20% of final amount only for fully paid partner sales', () => {
  const sales = [
    { id: 'paid', referredByContactId: 'partner-a', finalAmount: 1000, paidAmount: 1000, status: 'pago' },
    { id: 'partial', referredByContactId: 'partner-a', finalAmount: 500, paidAmount: 200, status: 'parcial' },
    { id: 'cancelled', referredByContactId: 'partner-a', finalAmount: 700, paidAmount: 700, status: 'cancelada' },
    { id: 'direct', referredByContactId: null, finalAmount: 900, paidAmount: 900, status: 'pago' },
  ] as Sale[];
  assert.deepEqual([...calculatePartnerCommissions(sales)], [['partner-a', 200]]);
});
