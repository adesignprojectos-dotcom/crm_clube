import { normalizeImportedRelationshipType, type ImportedContact } from './formatters';

/**
 * Importação de contactos a partir de documentos: CSV/TXT, Markdown (.md),
 * Word (.docx) e PDF.
 *
 * O texto extraído de qualquer formato passa pelo mesmo parser
 * (`parseContactsText`), que reconhece, por esta ordem:
 *  1. Tabelas delimitadas com cabeçalho (CSV, tabela Markdown, tabela Word/PDF
 *     convertida para texto com tabulações ou espaços múltiplos);
 *  2. Blocos campo-a-campo (`Nome: …`, `Email: …`, `Telefone: …`), separados
 *     por linhas `---`/`***`/`===`, por títulos Markdown ou pela repetição do
 *     campo Nome;
 *  3. Linhas livres com nome + email/telefone (listas de contactos).
 */

export type ContactImportFileFormat = 'csv' | 'txt' | 'md' | 'docx' | 'pdf';

export type ExtractedContactRows = {
  rows: ImportedContact[];
  format: ContactImportFileFormat;
  /** Rótulo legível do formato (ex.: "Word (.docx)"). */
  label: string;
  /** Texto/base lido do ficheiro (para formatos de texto, é o conteúdo original). */
  text: string;
};

export const MAX_CONTACT_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
export const CONTACT_IMPORT_ACCEPT = '.csv,.txt,.md,.markdown,.docx,.pdf';

const DEFAULT_SOURCE = 'Importação CSV';

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Texto do cabeçalho normalizado: minúsculas, sem acentos nem pontuação. */
function normalizeHeaderCell(value: string): string {
  return stripAccents(value).replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim();
}

function parseImportedJoinedAt(raw?: string): string | undefined {
  const value = String(raw || '').trim();
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const ddmmyyyy = value.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  return undefined;
}

function toImportedContact(partial: {
  fullName?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  jobTitle?: string;
  sector?: string;
  province?: string;
  source?: string;
  relationshipType?: string;
  joinedAt?: string;
}, sourceLabel: string): ImportedContact {
  return {
    fullName: (partial.fullName || '').trim(),
    email: (partial.email || '').trim(),
    phone: (partial.phone || '').trim(),
    whatsapp: (partial.whatsapp || '').trim(),
    jobTitle: (partial.jobTitle || '').trim(),
    sector: (partial.sector || '').trim(),
    province: (partial.province || '').trim(),
    source: (partial.source || '').trim() || sourceLabel,
    relationshipType: normalizeImportedRelationshipType(partial.relationshipType) || undefined,
    joinedAt: parseImportedJoinedAt(partial.joinedAt),
  };
}

/* ------------------------------------------------------------------ */
/* Tabelas delimitadas (CSV, Markdown, Word/PDF em texto)              */
/* ------------------------------------------------------------------ */

type TableField = 'fullName' | 'email' | 'phone' | 'whatsapp' | 'jobTitle' | 'sector' | 'province' | 'source' | 'relationshipType' | 'joinedAt';

/** Ordem de atribuição das colunas — `whatsapp` antes de `phone`, `relacionamento` antes de `joinedAt=("inscri…")`. */
const TABLE_FIELD_TOKENS: Array<[TableField, string[]]> = [
  ['fullName', ['nome', 'name', 'contacto', 'contact']],
  ['email', ['email', 'e-mail', 'mail']],
  ['whatsapp', ['whatsapp']],
  ['phone', ['telefone', 'phone', 'telemovel', 'tel']],
  ['jobTitle', ['cargo', 'funcao', 'profissao', 'job', 'titulo']],
  ['sector', ['sector', 'setor', 'area', 'actividade', 'ramo']],
  ['province', ['provincia', 'cidade', 'city', 'localidade']],
  ['source', ['origem', 'source', 'proveniencia']],
  ['relationshipType', ['relacionamento', 'relationship', 'categoria', 'tipo']],
  ['joinedAt', ['inscricao', 'inscri', 'joined', 'registo']],
];

/**
 * O token tem de começar uma palavra na célula ("Telefone", "Tel.", "E-mail")
 * — nunca no meio de outra ("wate**la**" ou "Marcelo" não são cabeçalhos).
 */
function cellHasToken(cell: string, token: string): boolean {
  let index = cell.indexOf(token);
  while (index >= 0) {
    const before = index === 0 ? '' : cell[index - 1];
    if (!before || !/[a-z0-9]/.test(before)) return true;
    index = cell.indexOf(token, index + 1);
  }
  return false;
}

function mapHeaderCells(cells: string[]): Partial<Record<TableField, number>> {
  const headers = cells.map(normalizeHeaderCell);
  const used = new Set<number>();
  const map: Partial<Record<TableField, number>> = {};
  for (const [field, tokens] of TABLE_FIELD_TOKENS) {
    const idx = headers.findIndex((h, i) => !used.has(i) && tokens.some((t) => cellHasToken(h, t)));
    if (idx >= 0) {
      map[field] = idx;
      used.add(idx);
    }
  }
  return map;
}

function isMarkdownSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c.trim()));
}

/** Divide uma linha por um delimitador de um carácter, respeitando aspas duplas. */
function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === '') {
      inQuotes = true;
      cell = '';
    } else if (ch === delimiter) {
      cells.push(cell.trim());
      cell = '';
    } else {
      cell += ch;
    }
  }
  cells.push(cell.trim());
  return cells;
}

type Delimiter = string | 'spaces';

function splitLine(line: string, delimiter: Delimiter): string[] {
  if (delimiter === 'spaces') return line.split(/\s{2,}/).map((c) => c.trim());
  const cells = splitDelimitedLine(line, delimiter);
  // Linhas Markdown começam/terminam com "|": descarta as células vazias das pontas.
  if (delimiter === '|') {
    if (cells[0] === '') cells.shift();
    if (cells[cells.length - 1] === '') cells.pop();
  }
  return cells;
}

function detectDelimiter(line: string): Delimiter | null {
  if (line.includes('|')) return '|';
  if (line.includes('\t')) return '\t';
  const commas = (line.match(/,/g) || []).length;
  const semicolons = (line.match(/;/g) || []).length;
  if (semicolons > 0 && semicolons >= commas) return ';';
  if (commas > 0) return ',';
  if (/\S\s{2,}\S/.test(line)) return 'spaces';
  return null;
}

/**
 * Uma linha só interrompe a leitura se for mesmo um novo cabeçalho: tem de
 * mapear identidade nas MESMAS colunas do cabeçalho original. Uma linha de
 * dados com um nome tipo "Telmo" ou "watela" nunca cumpre esta condição.
 */
function isRepeatedHeaderRow(
  cells: string[],
  original: Partial<Record<TableField, number>>
): boolean {
  const next = mapHeaderCells(cells);
  const identityFields: TableField[] = ['email', 'phone', 'whatsapp'];
  const mapped = identityFields.filter((field) => next[field] !== undefined);
  if (mapped.length < 2) return false;
  const aligned = identityFields.every(
    (field) => original[field] === undefined || next[field] === original[field]
  );
  return aligned && (next.fullName !== undefined || next.email !== undefined);
}

function parseDelimitedTable(lines: string[], sourceLabel: string): ImportedContact[] {
  for (let i = 0; i < lines.length; i += 1) {
    const delimiter = detectDelimiter(lines[i]);
    if (!delimiter) continue;
    const headerCells = splitLine(lines[i], delimiter);
    if (headerCells.length < 2) continue;
    const col = mapHeaderCells(headerCells);
    const hasName = col.fullName !== undefined;
    const hasIdentity = col.email !== undefined || col.phone !== undefined || col.whatsapp !== undefined;
    // Cabeçalho válido: tem Nome (com outra coluna conhecida) ou Email+Telefone.
    if (!hasIdentity || (!hasName && col.email === undefined)) continue;

    const rows: ImportedContact[] = [];
    for (let j = i + 1; j < lines.length; j += 1) {
      const cells = splitLine(lines[j], delimiter);
      // Linha curta (nota, total, texto solto): ignora em vez de parar a leitura.
      if (cells.length < 2) continue;
      if (isMarkdownSeparatorRow(cells)) continue;
      // Para só se for mesmo outro cabeçalho (mesmas colunas de identidade) —
      // nunca por uma linha de dados que pareça conter palavras de cabeçalho.
      if (isRepeatedHeaderRow(cells, col)) break;
      const pick = (field: TableField) => (col[field] !== undefined ? cells[col[field] as number] || '' : '');
      const fullName = hasName ? pick('fullName') : cells[0] || '';
      if (!fullName) continue;
      rows.push(toImportedContact({
        fullName,
        email: pick('email'),
        phone: pick('phone'),
        whatsapp: pick('whatsapp'),
        jobTitle: pick('jobTitle'),
        sector: pick('sector'),
        province: pick('province'),
        source: pick('source'),
        relationshipType: pick('relationshipType'),
        joinedAt: pick('joinedAt'),
      }, sourceLabel));
    }
    if (rows.length > 0) return rows;
  }
  return [];
}

/* ------------------------------------------------------------------ */
/* Blocos campo-a-campo (Nome: / Email: / Telefone: …)                 */
/* ------------------------------------------------------------------ */

const KV_ALIASES: Record<string, keyof Omit<ImportedContact, 'source'>> = {
  nome: 'fullName', nomecompleto: 'fullName', name: 'fullName', fullname: 'fullName', contacto: 'fullName', contact: 'fullName',
  email: 'email', mail: 'email',
  telefone: 'phone', phone: 'phone', telemovel: 'phone', numerodetelefone: 'phone', contactotelefonico: 'phone', telefonewhatsapp: 'phone',
  whatsapp: 'whatsapp', whats: 'whatsapp', whatsap: 'whatsapp',
  cargo: 'jobTitle', funcao: 'jobTitle', jobtitle: 'jobTitle', job: 'jobTitle', profissao: 'jobTitle',
  sector: 'sector', setor: 'sector', area: 'sector', areadeactividade: 'sector', setordeactividade: 'sector', ramo: 'sector',
  provincia: 'province', cidade: 'province', localidade: 'province',
  origem: 'source' as never, source: 'source' as never, fonte: 'source' as never,
  relacionamento: 'relationshipType', tipoderelacionamento: 'relationshipType', categoria: 'relationshipType', tipodecontacto: 'relationshipType', tipo: 'relationshipType',
  datadeinscricao: 'joinedAt', inscricao: 'joinedAt', joinedat: 'joinedAt', dataderegisto: 'joinedAt',
};

function normalizeKey(value: string): string {
  return stripAccents(value).replace(/[^a-z0-9]+/g, '');
}

function matchKeyLine(line: string): { key: string; value: string } | null {
  const bold = line.match(/^\*\*(.+?):\*\*\s*(.*)$/);
  if (bold) return { key: bold[1], value: bold[2] };
  const plain = line.match(/^([A-Za-zÀ-ÿ][\wÀ-ÿ .\/-]*?)\s*:\s*(.*)$/);
  if (plain && KV_ALIASES[normalizeKey(plain[1])]) return { key: plain[1], value: plain[2] };
  const dashed = line.match(/^([A-Za-zÀ-ÿ][\wÀ-ÿ .\/]*?)\s+-\s+(.*)$/);
  if (dashed && KV_ALIASES[normalizeKey(dashed[1])]) return { key: dashed[1], value: dashed[2] };
  return null;
}

const SEPARATOR_LINE = /^\s*(?:-{3,}|\*{3,}|={3,}|_{3,})\s*$/;
const HEADING_LINE = /^#{1,6}\s+(.+)$/;
/** Títulos genéricos de documento que não são nomes de contacto. */
const GENERIC_HEADING = /^(lista|directorio|diretorio|base de dados|contactos|clients|importa)/i;

type KvBlock = { heading?: string; lines: string[] };

function splitKvBlocks(lines: string[]): KvBlock[] {
  const blocks: KvBlock[] = [];
  let current: KvBlock = { lines: [] };
  for (const raw of lines) {
    const line = raw.trim();
    if (SEPARATOR_LINE.test(line)) {
      blocks.push(current);
      current = { lines: [] };
      continue;
    }
    const heading = line.match(HEADING_LINE);
    if (heading) {
      blocks.push(current);
      current = { heading: heading[1].replace(/\*\*/g, '').trim(), lines: [] };
      continue;
    }
    current.lines.push(line);
  }
  blocks.push(current);
  return blocks.filter((b) => b.lines.length > 0 || b.heading);
}

function parseKvBlock(block: KvBlock, sourceLabel: string): ImportedContact[] {
  const contacts: ImportedContact[] = [];
  let current: Partial<Record<keyof ImportedContact, string>> = {};
  let fieldCount = 0;

  const flush = (useHeading: boolean) => {
    const fullName = current.fullName || (useHeading && block.heading && !GENERIC_HEADING.test(stripAccents(block.heading)) ? block.heading : '');
    if (fullName && (current.email || current.phone || current.whatsapp)) {
      contacts.push(toImportedContact({
        fullName,
        email: current.email,
        phone: current.phone,
        whatsapp: current.whatsapp,
        jobTitle: current.jobTitle,
        sector: current.sector,
        province: current.province,
        source: current.source,
        relationshipType: current.relationshipType,
        joinedAt: current.joinedAt,
      }, sourceLabel));
    }
    current = {};
    fieldCount = 0;
  };

  for (const rawLine of block.lines) {
    // Marcador de lista só quando seguido de espaço — senão destruía o `**Campo:**` do Markdown.
    const line = rawLine.replace(/^[-*•·]\s+/, '').trim();
    if (!line) continue;
    const match = matchKeyLine(line);
    if (!match) continue;
    const field = KV_ALIASES[normalizeKey(match.key)] as keyof ImportedContact | undefined;
    if (!field) continue;
    // O campo Nome a repetir-se assinala um novo contacto no mesmo bloco.
    if (field === 'fullName' && current.fullName && fieldCount > 0) flush(false);
    (current as Record<string, string>)[field] = match.value.trim();
    fieldCount += 1;
  }
  flush(true);
  return contacts;
}

function parseKeyValueBlocks(lines: string[], sourceLabel: string): ImportedContact[] {
  return splitKvBlocks(lines).flatMap((block) => parseKvBlock(block, sourceLabel));
}

/* ------------------------------------------------------------------ */
/* Linhas livres (listas de contactos em texto corrido)                */
/* ------------------------------------------------------------------ */

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /\+?\d[\d\s().-]{6,}\d/g;

function cleanFreeName(candidate: string): string {
  return candidate
    .replace(EMAIL_RE, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^[\s\-*•·|;,—–:]+/, '')
    .replace(/[\s\-*•·|;,—–:]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFreeLines(lines: string[], sourceLabel: string): ImportedContact[] {
  const rows: ImportedContact[] = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(/^#{1,6}\s+/, '').trim();
    if (!line) continue;
    const email = line.match(EMAIL_RE)?.[0] || '';
    const phoneCandidates = [...line.matchAll(PHONE_RE)]
      .map((m) => ({ raw: m[0], digits: m[0].replace(/\D/g, '') }))
      .filter((p) => p.digits.length >= 7 && p.digits.length <= 15 && !(email && p.digits === email.replace(/\D/g, '')));
    // Sem email nem telefone reconhecíveis, a linha não é um contacto.
    if (!email && phoneCandidates.length === 0) continue;
    // Cabeçalho disfarçado de linha ("Nome | Email | Telefone") não é contacto.
    const lowered = stripAccents(line);
    if (lowered.includes('nome') && lowered.includes('email') && lowered.includes('telefone')) continue;

    const phoneMatch = phoneCandidates[0];
    const isWhatsAppLine = /whatsapp/i.test(line);
    // Nome: primeiro segmento separado por " — ", "|" ou ";" já sem email/telefone.
    const segments = line.split(/\s[—–]\s|\s\|\s|;|•/).map((s) => s.trim()).filter(Boolean);
    let fullName = '';
    for (const segment of segments) {
      const cleaned = cleanFreeName(phoneMatch ? segment.replace(phoneMatch.raw, ' ') : segment);
      if (cleaned.length >= 3 && /[A-Za-zÀ-ÿ]/.test(cleaned) && !/^(email|telefone|telemovel|whatsapp|contacto)$/i.test(cleaned)) {
        fullName = cleaned;
        break;
      }
    }
    if (!fullName) {
      fullName = cleanFreeName(phoneMatch ? line.replace(phoneMatch.raw, ' ') : line);
    }
    if (fullName.length < 3 || !/[A-Za-zÀ-ÿ]/.test(fullName)) continue;

    rows.push(toImportedContact({
      fullName,
      email,
      phone: isWhatsAppLine ? '' : phoneMatch?.raw.trim() || '',
      whatsapp: isWhatsAppLine ? phoneMatch?.raw.trim() || '' : '',
    }, sourceLabel));
  }
  return rows;
}

/**
 * Lê contactos de um texto qualquer (conteúdo de CSV, Markdown, Word ou PDF já
 * convertido em texto). `sourceLabel` é gravado como origem dos contactos que
 * não trazem uma origem própria no documento.
 */
export function parseContactsText(text: string, sourceLabel: string = DEFAULT_SOURCE): ImportedContact[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const tableRows = parseDelimitedTable(lines, sourceLabel);
  if (tableRows.length > 0) return tableRows;

  const kvRows = parseKeyValueBlocks(lines, sourceLabel);
  if (kvRows.length > 0) return kvRows;

  return parseFreeLines(lines, sourceLabel);
}

/** Converte contactos lidos num documento para CSV canónico (pré-visualização editável no modal). */
export function contactsToCSV(rows: ImportedContact[]): string {
  const header = 'Nome,Email,Telefone,WhatsApp,Cargo,Sector,Provincia,Origem,Relacionamento,Data de inscrição';
  const escapeCell = (value: unknown) => {
    const text = String(value ?? '');
    return /[",;\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const body = rows.map((r) => [
    r.fullName, r.email, r.phone, r.whatsapp, r.jobTitle, r.sector, r.province, r.source, r.relationshipType, r.joinedAt,
  ].map(escapeCell).join(','));
  return [header, ...body].join('\n');
}

/**
 * Converte o HTML gerado por um .docx (Mammoth) em texto com estrutura:
 * tabelas em linhas delimitadas por tabulação, parágrafos/listas em linhas próprias.
 */
export function htmlToText(html: string): string {
  const decodeEntities = (value: string) => value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&');

  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    // Parágrafo imediatamente antes do fim de uma célula não é uma quebra de linha:
    // sem isto, "Nome</p></td>" partiria a tabela em linhas de uma só célula.
    .replace(/<\/p>\s*(?=<\/(?:td|th)>)/gi, '')
    .replace(/<\/p>\s*(?=<\/tr\s*>)/gi, '')
    .replace(/<\/tr\s*>/gi, '\n')
    .replace(/<\/(td|th)\s*>/gi, '\t')
    .replace(/<(br|\/p|\/li|\/h[1-6]|\/div|\/blockquote)[^>]*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((line) => decodeEntities(line).replace(/[ \t]+$/g, '').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* ------------------------------------------------------------------ */
/* Extracção a partir de um ficheiro escolhido pelo utilizador         */
/* ------------------------------------------------------------------ */

function fileExtension(name: string): string {
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : '';
}

async function extractTextFromPdf(file: File, pdfWorkerSrc?: string): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  if (pdfWorkerSrc) pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;
  const data = new Uint8Array(await file.arrayBuffer());
  const document = await pdfjs.getDocument({ data }).promise;
  try {
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let line = '';
      for (const item of content.items) {
        const textItem = item as { str?: string; hasEOL?: boolean };
        if (!textItem.str) continue;
        line += textItem.str;
        if (textItem.hasEOL) {
          lines.push(line);
          line = '';
        } else {
          line += ' ';
        }
      }
      if (line.trim()) lines.push(line);
      pages.push(...lines);
    }
    return pages.join('\n');
  } finally {
    // pdfjs-dist v6 dispensa `destroy()`: o documento é libertado pelo GC do browser.
  }
}

async function extractTextFromDocx(file: File): Promise<string> {
  const mammothModule = (await import('mammoth')) as unknown as {
    default?: { convertToHtml: (input: { arrayBuffer?: ArrayBuffer; buffer?: Buffer }) => Promise<{ value: string }> };
    convertToHtml?: (input: { arrayBuffer?: ArrayBuffer; buffer?: Buffer }) => Promise<{ value: string }>;
  };
  const convertToHtml = mammothModule.default?.convertToHtml ?? mammothModule.convertToHtml;
  if (!convertToHtml) throw new Error('Não foi possível carregar o leitor de documentos Word.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  // No browser o Mammoth lê `arrayBuffer`; em Node (testes) lê `buffer`.
  const input = typeof Buffer !== 'undefined' ? { buffer: Buffer.from(bytes) } : { arrayBuffer: bytes.buffer };
  const { value: html } = await convertToHtml(input);
  return htmlToText(html);
}

/**
 * Lê um ficheiro de contactos (CSV, TXT, Markdown, Word .docx ou PDF) e devolve
 * os contactos identificados. Para CSV/TXT/Markdown devolve também o texto
 * original (`text`) para continuar editável no modal.
 */
export async function extractContactRowsFromFile(
  file: File,
  options?: { pdfWorkerSrc?: string }
): Promise<ExtractedContactRows> {
  if (file.size > MAX_CONTACT_IMPORT_FILE_BYTES) {
    throw new Error(`O ficheiro "${file.name}" excede o tamanho máximo de ${Math.round(MAX_CONTACT_IMPORT_FILE_BYTES / (1024 * 1024))} MB.`);
  }
  const ext = fileExtension(file.name);

  if (ext === 'csv' || ext === 'txt') {
    const text = await file.text();
    return { rows: parseContactsText(text, 'Importação CSV'), format: ext, label: ext === 'csv' ? 'CSV' : 'Texto', text };
  }
  if (ext === 'md' || ext === 'markdown') {
    const text = await file.text();
    return { rows: parseContactsText(text, 'Importação Markdown'), format: 'md', label: 'Markdown (.md)', text };
  }
  if (ext === 'docx') {
    try {
      const text = await extractTextFromDocx(file);
      return { rows: parseContactsText(text, 'Importação Word'), format: 'docx', label: 'Word (.docx)', text };
    } catch (error) {
      if (error instanceof Error && /Word/i.test(error.message)) throw error;
      throw new Error('Não foi possível ler o ficheiro Word. Confirme que é um documento .docx válido.');
    }
  }
  if (ext === 'doc') {
    throw new Error('Ficheiros .doc antigos não são suportados — no Word, guarde o documento como .docx e tente novamente.');
  }
  if (ext === 'pdf') {
    let text: string;
    try {
      text = await extractTextFromPdf(file, options?.pdfWorkerSrc);
    } catch {
      throw new Error('Não foi possível ler o PDF. Confirme que o ficheiro não está danificado nem protegido por palavra-passe.');
    }
    return { rows: parseContactsText(text, 'Importação PDF'), format: 'pdf', label: 'PDF', text };
  }
  throw new Error(`Formato não suportado${ext ? ` (.${ext})` : ''}. Importe ficheiros CSV, Markdown (.md), Word (.docx) ou PDF.`);
}
