import * as XLSX from 'xlsx';
import type { Contact, Workspace } from '../types/crm';

export function formatCurrency(value: number | string | null | undefined, currency = 'AOA'): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `0 ${currency}`;
  try {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: currency === 'AOA' ? 'AOA' : currency === 'EUR' ? 'EUR' : currency === 'BRL' ? 'BRL' : 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${num.toLocaleString('pt-PT')} ${currency}`;
  }
}

export function formatCompactCurrency(value: number | string | null | undefined, currency = 'AOA'): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `0 ${currency}`;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace('.', ',')}M ${currency}`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}K ${currency}`;
  return `${sign}${Math.round(abs)} ${currency}`;
}

export function formatDatePT(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function daysFromNowISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const MAX_UPLOAD_FILE_BYTES = 2 * 1024 * 1024;

export function readFileAsDataUrl(file: File): Promise<{ name: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result || '') });
    reader.onerror = () => reject(new Error('Não foi possível ler o ficheiro.'));
    reader.readAsDataURL(file);
  });
}

export function exportRowsToExcel(filename: string, sheetName: string, rows: Array<Record<string, unknown>>): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export type ImportedContact = Partial<Contact> & {
  relationshipType?: string;
  joinedAt?: string;
};

const IMPORT_RELATIONSHIP_ALIASES: Record<string, string> = {
  parceiro: 'parceiro',
  parceiros: 'parceiro',
  parceiro_comercial: 'parceiro',
  partner: 'parceiro',
  partners: 'parceiro',
  potencial_parceiro: 'potencial_parceiro',
  potenciais_parceiros: 'potencial_parceiro',
  candidato: 'potencial_parceiro',
  candidato_a_parceiro: 'potencial_parceiro',
  potencial_cliente: 'potencial_cliente',
  potenciais_clientes: 'potencial_cliente',
  prospecto: 'potencial_cliente',
  cliente: 'cliente',
  clientes: 'cliente',
  fornecedor: 'fornecedor',
  fornecedores: 'fornecedor',
};

export function normalizeImportedRelationshipType(raw?: string | null): string {
  const value = String(raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\s-]+/g, '_');
  if (!value) return '';
  return IMPORT_RELATIONSHIP_ALIASES[value] ?? value;
}

function parseImportedJoinedAt(raw?: string): string | undefined {
  const value = String(raw || '').trim();
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const ddmmyyyy = value.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  return undefined;
}

export function parseContactsCSV(csvText: string): ImportedContact[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (line: string) => {
    const delimiter = line.includes(';') && !line.includes(',') ? ';' : ',';
    return line.split(delimiter).map((cell) => cell.replace(/^"|"$/g, '').trim());
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  const idx = (names: string[]) => headers.findIndex((h) => names.some((n) => h.includes(n)));

  const iName = idx(['nome', 'name']);
  const iEmail = idx(['email', 'e-mail']);
  const iPhone = idx(['telefone', 'phone', 'telem']);
  const iWhatsApp = idx(['whatsapp']);
  const iJob = idx(['cargo', 'job', 'função']);
  const iSector = idx(['sector', 'setor', 'area']);
  const iProvince = idx(['prov', 'cidade', 'city']);
  const iSource = idx(['origem', 'source']);
  const iRelationship = idx(['relacionamento', 'relationship', 'tipo']);
  const iJoinedAt = idx(['inscri', 'joined']);

  const parsed: ImportedContact[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitRow(lines[i]);
    const fullName = iName >= 0 ? cols[iName] : cols[0];
    if (!fullName) continue;
    parsed.push({
      fullName,
      email: iEmail >= 0 ? cols[iEmail] || '' : '',
      phone: iPhone >= 0 ? cols[iPhone] || '' : '',
      whatsapp: iWhatsApp >= 0 ? cols[iWhatsApp] || '' : '',
      jobTitle: iJob >= 0 ? cols[iJob] || '' : '',
      sector: iSector >= 0 ? cols[iSector] || '' : '',
      province: iProvince >= 0 ? cols[iProvince] || '' : '',
      source: iSource >= 0 ? cols[iSource] || 'Importação CSV' : 'Importação CSV',
      relationshipType: iRelationship >= 0 ? normalizeImportedRelationshipType(cols[iRelationship]) || undefined : undefined,
      joinedAt: iJoinedAt >= 0 ? parseImportedJoinedAt(cols[iJoinedAt]) : undefined,
    });
  }
  return parsed;
}
