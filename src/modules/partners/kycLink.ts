import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** Validade do link público de preenchimento do primeiro saque. */
export const WITHDRAWAL_KYC_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface WithdrawalKycLinkState {
  expiresAt?: string | Date | null;
  consumedAt?: string | Date | null;
  revokedAt?: string | Date | null;
}

function toTime(value: string | Date): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

/** Token bruto enviado ao parceiro (32 bytes aleatórios, base64url). */
export function generateWithdrawalKycToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Hash guardado na BD — o token bruto nunca é persistido. */
export function hashWithdrawalKycToken(token: string): string {
  return createHash('sha256').update(String(token || '')).digest('hex');
}

export function withdrawalKycTokenMatches(token: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashWithdrawalKycToken(token), 'utf8');
  const stored = Buffer.from(String(storedHash || ''), 'utf8');
  if (candidate.length !== stored.length || candidate.length === 0) return false;
  return timingSafeEqual(candidate, stored);
}

export function computeWithdrawalKycLinkExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + WITHDRAWAL_KYC_LINK_TTL_MS);
}

/** Um link só é utilizável se não estiver consumido, revogado nem expirado. */
export function isWithdrawalKycLinkUsable(link: WithdrawalKycLinkState, now: Date = new Date()): boolean {
  if (link.consumedAt || link.revokedAt || !link.expiresAt) return false;
  const expiresAt = toTime(link.expiresAt);
  return Number.isFinite(expiresAt) && expiresAt > now.getTime();
}
