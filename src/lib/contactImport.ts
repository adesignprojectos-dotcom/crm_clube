import type { Contact } from '../types/crm';

/** Limite por omissão de contactos novos criados numa única importação de CSV. */
export const DEFAULT_IMPORT_LIMIT = 500;

export type ImportIdentity = {
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
};

export type ExistingContactRecord = ImportIdentity & {
  id?: string;
  fullName?: string;
  archived?: boolean;
};

export type ImportRow = ImportIdentity & {
  fullName?: string;
  jobTitle?: string;
  sector?: string;
  province?: string;
  source?: string;
  relationshipType?: string;
  joinedAt?: string;
};

export type ImportPreview<R extends ImportRow, T extends ExistingContactRecord> = {
  /** Total de linhas válidas lidas do CSV. */
  total: number;
  /** Linhas que vão criar um contacto novo. */
  fresh: R[];
  /** Linhas que coincidem com um contacto já cadastrado na base. */
  registered: Array<{ row: R; rowName: string; contact: T }>;
  /** Linhas repetidas dentro do próprio ficheiro. */
  repeated: R[];
  /** Linhas ignoradas por exceder o limite de importação. */
  overLimit: number;
  /** Limite efectivo aplicado. */
  limit: number;
};

/**
 * Normaliza telefone/email/whatsapp para comparar identidades
 * (remove espaços, parênteses, traços, pontos e maiúsculas).
 */
export function normalizeContactIdentity(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s()+\-./]/g, '');
}

/**
 * Procura um contacto já existente com a mesma identidade (email, telefone ou whatsapp).
 * Contactos arquivados nunca são considerados correspondências.
 */
export function findExistingContact<T extends ExistingContactRecord>(
  candidate: ImportIdentity,
  existing: T[]
): T | null {
  const email = normalizeContactIdentity(candidate.email);
  const phone = normalizeContactIdentity(candidate.phone);
  const whatsapp = normalizeContactIdentity(candidate.whatsapp);
  if (!email && !phone && !whatsapp) return null;
  return (
    existing.find((contact) => {
      if (contact.archived) return false;
      const existingEmail = normalizeContactIdentity(contact.email);
      const existingPhone = normalizeContactIdentity(contact.phone);
      const existingWhatsapp = normalizeContactIdentity(contact.whatsapp);
      return Boolean(
        (email && existingEmail && email === existingEmail) ||
          (phone.length >= 6 && (phone === existingPhone || phone === existingWhatsapp)) ||
          (whatsapp.length >= 6 && (whatsapp === existingWhatsapp || whatsapp === existingPhone))
      );
    }) ?? null
  );
}

/**
 * Classifica as linhas de uma importação em: novos, já cadastrados,
 * repetidos no ficheiro e fora do limite — replicando exactamente a regra
 * usada na criação (API e modo demonstração) para a pré-visualização bater certo.
 */
export function previewImportRows<R extends ImportRow, T extends ExistingContactRecord>(
  rows: R[],
  existing: T[],
  limit: number = DEFAULT_IMPORT_LIMIT
): ImportPreview<R, T> {
  const effectiveLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : DEFAULT_IMPORT_LIMIT;
  const pool: ExistingContactRecord[] = [...existing];
  const fresh: R[] = [];
  const registered: Array<{ row: R; rowName: string; contact: T }> = [];
  const repeated: R[] = [];
  let overLimit = 0;

  rows.forEach((row, index) => {
    if (index >= effectiveLimit) {
      overLimit += 1;
      return;
    }
    const match = findExistingContact(row, pool);
    if (match) {
      if (match.id) registered.push({ row, rowName: row.fullName || '', contact: match as T });
      else repeated.push(row);
      return;
    }
    fresh.push(row);
    pool.push({ email: row.email, phone: row.phone, whatsapp: row.whatsapp, archived: false });
  });

  return { total: rows.length, fresh, registered, repeated, overLimit, limit: effectiveLimit };
}

/** Contactos devolvidos pela importação (novos + já existentes coincidentes). */
export type ContactImportTarget = { id: string; fullName: string };

export type ContactImportResult = {
  /** Contactos novos criados. */
  count: number;
  /** Linhas que coincidiam com contactos já cadastrados. */
  registeredCount: number;
  /** Linhas repetidas dentro do ficheiro. */
  repeatedCount: number;
  /** Linhas ignoradas por exceder o limite. */
  overLimitCount: number;
  /** Relacionamentos criados (novos ou acrescentados a contactos já existentes). */
  relationshipsCreated: number;
  /** Contactos novos criados (com id). */
  created: Contact[];
  /** Contactos já existentes que a lista alcança. */
  registeredContacts: ContactImportTarget[];
};

export function toImportTarget(contact: Contact): ContactImportTarget {
  return { id: contact.id, fullName: contact.fullName };
}
