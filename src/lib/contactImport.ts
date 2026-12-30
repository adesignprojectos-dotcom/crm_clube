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
 * Normaliza o nome completo para comparação: sem acentos, minúsculas,
 * sem pontuação e com espaços colapsados ("José  Eduardo." → "jose eduardo").
 */
export function normalizeContactName(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Nomes demasiado curtos não são identidade suficiente (evita falsos positivos). */
const MIN_NAME_LENGTH = 4;

/**
 * Chaves comparáveis de um telefone: os dígitos originais e a forma local,
 * para "923 111 222", "+244 923 111 222", "00244 923111222" e "0 923 111 222"
 * serem a mesma identidade.
 */
export function phoneIdentityKeys(value: unknown): string[] {
  const raw = String(value ?? '').replace(/\D/g, '');
  if (raw.length < 6) return [];
  let local = raw;
  if (local.startsWith('00')) local = local.slice(2);
  if (local.startsWith('244') && local.length >= 10) local = local.slice(3);
  if (local.length === 10 && local.startsWith('0')) local = local.slice(1);
  return local === raw ? [raw] : [raw, local];
}

const overlaps = (a: string[], b: string[]) => a.some((key) => b.includes(key));

/**
 * Procura um contacto já existente com a mesma identidade (email, telefone ou
 * whatsapp). Contactos arquivados nunca são considerados correspondências.
 *
 * Quando a identidade não coincide (ou a linha nem traz email/telefone), cai
 * para a comparação do nome completo normalizado — é o caso típico das listas
 * de inscrição, onde o mesmo número aparece com/sem +244 e o nome sem acentos.
 */
export function findExistingContact<T extends ExistingContactRecord>(
  candidate: ImportIdentity & { fullName?: string },
  existing: T[]
): T | null {
  const email = normalizeContactIdentity(candidate.email);
  const phone = phoneIdentityKeys(candidate.phone);
  const whatsapp = phoneIdentityKeys(candidate.whatsapp);
  const name = normalizeContactName(candidate.fullName);

  if (email || phone.length > 0 || whatsapp.length > 0) {
    const match = existing.find((contact) => {
      if (contact.archived) return false;
      const existingEmail = normalizeContactIdentity(contact.email);
      const existingPhone = phoneIdentityKeys(contact.phone);
      const existingWhatsapp = phoneIdentityKeys(contact.whatsapp);
      return Boolean(
        (email && existingEmail && email === existingEmail) ||
          (phone.length > 0 && (overlaps(phone, existingPhone) || overlaps(phone, existingWhatsapp))) ||
          (whatsapp.length > 0 && (overlaps(whatsapp, existingWhatsapp) || overlaps(whatsapp, existingPhone)))
      );
    });
    if (match) return match;
  }

  if (name.length < MIN_NAME_LENGTH) return null;
  return (
    existing.find(
      (contact) => !contact.archived && normalizeContactName(contact.fullName) === name
    ) ?? null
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
    pool.push({
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      whatsapp: row.whatsapp,
      archived: false,
    });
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
