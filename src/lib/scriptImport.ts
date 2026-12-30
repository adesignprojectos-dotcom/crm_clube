/**
 * Importação de scripts comerciais (página Comunicação → Scripts).
 *
 * Formatos aceites na zona de importar/colar do modal:
 *  1. JSON — array de scripts, objeto `{ "scripts": [...] }` ou um único script.
 *  2. Markdown — documento com secções (`### 01. Título`) e campos `**Campo:** valor`
 *     (ex.: banco de scripts exportado como .md); as secções sem campos são ignoradas.
 *  3. Blocos de texto — pares `Campo: valor` separados por uma linha `---`, `***` ou `===`
 *     (a mensagem pode ocupar várias linhas; campos em português ou inglês).
 *  4. Texto simples — uma linha de título + corpo da mensagem (script único).
 */

export type ScriptDraft = {
  title: string;
  category: string;
  objective: string;
  channel: string;
  usageContext: string;
  message: string;
  argumentsList: string;
  recommendedNextStep: string;
};

export type ScriptImportFormat = 'json' | 'blocos' | 'texto' | 'markdown';

export type ScriptImportParse = {
  scripts: ScriptDraft[];
  format: ScriptImportFormat;
  /** Mensagem de erro quando o conteúdo não pôde ser lido. */
  error?: string;
};

const EMPTY_DRAFT: ScriptDraft = {
  title: '',
  category: 'Primeiro contacto',
  objective: '',
  channel: 'WhatsApp',
  usageContext: '',
  message: '',
  argumentsList: '',
  recommendedNextStep: '',
};

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Chave de campo normalizada (sem acentos, caixa, espaços ou pontuação) → alias. */
function normalizeKey(value: string): string {
  return stripAccents(value).replace(/[^\p{L}\p{N}]+/gu, '');
}

/** Chave normalizada → campo do rascunho. */
const KEY_ALIASES: Record<string, keyof ScriptDraft> = {
  titulo: 'title',
  title: 'title',
  nome: 'title',
  categoria: 'category',
  category: 'category',
  objectivo: 'objective',
  objetivo: 'objective',
  objective: 'objective',
  canal: 'channel',
  channel: 'channel',
  contexto: 'usageContext',
  usagecontext: 'usageContext',
  contextodeuso: 'usageContext',
  uso: 'usageContext',
  mensagem: 'message',
  message: 'message',
  texto: 'message',
  conteudo: 'message',
  content: 'message',
  argumentos: 'argumentsList',
  arguments: 'argumentsList',
  argumentslist: 'argumentsList',
  argumentos1porlinha: 'argumentsList',
  proximopasso: 'recommendedNextStep',
  nextstep: 'recommendedNextStep',
  recommendednextstep: 'recommendedNextStep',
  passoseguinte: 'recommendedNextStep',
};

function asDraft(partial: Partial<ScriptDraft>): ScriptDraft {
  const message = (partial.message ?? '').trim();
  const title = (partial.title ?? '').trim() || 'Script importado';
  const clean = Object.fromEntries(
    Object.entries(partial).filter(([, value]) => typeof value === 'string')
  ) as Partial<ScriptDraft>;
  return { ...EMPTY_DRAFT, ...clean, title, message };
}

function fromJson(value: unknown): ScriptDraft[] {
  const items = Array.isArray(value)
    ? value
    : value && typeof value === 'object' && Array.isArray((value as { scripts?: unknown }).scripts)
      ? ((value as { scripts: unknown[] }).scripts)
      : value && typeof value === 'object'
        ? [value]
        : [];
  return items
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const pick = (...keys: string[]) => {
        for (const key of keys) {
          const found = Object.keys(item).find((candidate) => normalizeKey(candidate) === normalizeKey(key));
          if (found && typeof item[found] === 'string') return item[found] as string;
        }
        return '';
      };
      const args = (() => {
        for (const key of ['argumentsList', 'argumentos', 'arguments']) {
          const found = Object.keys(item).find((candidate) => normalizeKey(candidate) === normalizeKey(key));
          if (found && Array.isArray(item[found])) return (item[found] as unknown[]).join('\n');
          if (found && typeof item[found] === 'string') return item[found] as string;
        }
        return '';
      })();
      return asDraft({
        title: pick('title', 'título', 'titulo', 'nome'),
        category: pick('category', 'categoria'),
        objective: pick('objective', 'objectivo', 'objetivo'),
        channel: pick('channel', 'canal'),
        usageContext: pick('usageContext', 'contexto', 'contexto de uso'),
        message: pick('message', 'mensagem', 'texto', 'conteúdo', 'conteudo'),
        argumentsList: args,
        recommendedNextStep: pick('recommendedNextStep', 'próximo passo', 'proximo passo', 'nextStep'),
      });
    })
    .filter((draft) => draft.message.length > 0 || draft.title !== 'Script importado');
}

const SEPARATOR_LINE = /^\s*(?:-{3,}|\*{3,}|={3,}|_{3,})\s*$/;
const HEADING_LINE = /^#{1,6}\s+/;
/** Linha de campo em negrito markdown: `**Título:** valor`. */
const BOLD_KEY_LINE = /^\s*\*\*(.+?):\*\*\s*(.*)$/;
/** Linha de campo simples: `Título: valor`. */
const PLAIN_KEY_LINE = /^\s*([A-Za-zÀ-ÿ][\wÀ-ÿ /-]*?)\s*:\s*(.*)$/;

function matchKeyLine(line: string): { key: string; value: string } | null {
  const bold = line.match(BOLD_KEY_LINE);
  if (bold) return { key: bold[1], value: bold[2] };
  const plain = line.match(PLAIN_KEY_LINE);
  if (plain) return { key: plain[1], value: plain[2] };
  return null;
}

/** Verdadeiro se o bloco contém pelo menos um campo reconhecido (ex.: `**Mensagem:**`). */
function hasRecognizedKey(block: string): boolean {
  return block.split(/\r?\n/).some((line) => {
    const match = matchKeyLine(line);
    return Boolean(match && KEY_ALIASES[normalizeKey(match.key)]);
  });
}

function parseBlock(block: string): ScriptDraft | null {
  const lines = block.split(/\r?\n/);
  const draft: Partial<ScriptDraft> = {};
  let currentKey: keyof ScriptDraft | null = null;
  let sawKey = false;
  const looseLines: string[] = [];

  for (const line of lines) {
    if (SEPARATOR_LINE.test(line)) continue;
    const match = matchKeyLine(line);
    const alias = match ? KEY_ALIASES[normalizeKey(match.key)] : undefined;
    if (match && alias) {
      sawKey = true;
      currentKey = alias;
      draft[alias] = ((draft[alias] as string) ? `${draft[alias]}\n` : '') + match.value;
      continue;
    }
    if (sawKey && currentKey) {
      // Listas de argumentos entram sem os marcadores "- " / "* ".
      const value = currentKey === 'argumentsList' ? line.replace(/^\s*[-*•]\s*/, '') : line;
      draft[currentKey] = `${draft[currentKey] as string}\n${value}`;
      continue;
    }
    looseLines.push(line);
  }

  if (sawKey) return asDraft(draft);

  // Sem chaves: primeira linha (curta) serve de título, o resto é a mensagem.
  const content = looseLines.join('\n').trim();
  if (!content) return null;
  const [first, ...rest] = content.split(/\r?\n/);
  const useFirstAsTitle = first.trim().length > 0 && first.trim().length <= 80 && rest.join('').trim().length > 0;
  return asDraft({
    title: useFirstAsTitle ? first.trim() : '',
    message: useFirstAsTitle ? rest.join('\n').trim() : content,
  });
}

/** Lê o conteúdo colado/carregado e devolve os scripts detectados (um ou vários). */
export function parseScriptsText(text: string): ScriptImportParse {
  const trimmed = text.trim();
  if (!trimmed) return { scripts: [], format: 'texto' };

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const scripts = fromJson(JSON.parse(trimmed));
      if (scripts.length > 0) return { scripts, format: 'json' };
      return { scripts: [], format: 'json', error: 'O JSON não contém nenhum script com mensagem.' };
    } catch {
      return { scripts: [], format: 'json', error: 'JSON inválido — confirme a sintaxe do conteúdo colado.' };
    }
  }

  const lines = trimmed.split(/\r?\n/);

  // Documento markdown (ex.: banco de scripts com secções `###` e campos `**Campo:**`).
  if (lines.some((line) => HEADING_LINE.test(line))) {
    const sections: { heading: string; body: string }[] = [];
    let current: { heading: string; body: string } | null = null;
    for (const line of lines) {
      if (HEADING_LINE.test(line)) {
        current = { heading: line.replace(HEADING_LINE, '').trim(), body: '' };
        sections.push(current);
        continue;
      }
      if (current) current.body += `${line}\n`;
    }
    const scripts = sections
      // Ignora capas/introduções e secções sem campos (ex.: "Orientações gerais").
      .filter((section) => hasRecognizedKey(section.body))
      .map((section) => {
        const draft = parseBlock(section.body);
        if (!draft) return null;
        if (draft.title === 'Script importado') {
          const heading = section.heading.replace(/^\d+[.)]\s*/, '').trim();
          if (heading) draft.title = heading;
        }
        return draft;
      })
      .filter((draft): draft is ScriptDraft => Boolean(draft && draft.message.length > 0));
    if (scripts.length > 0) return { scripts, format: 'markdown' };
    return {
      scripts: [],
      format: 'markdown',
      error: 'Não foi possível detectar nenhum script neste documento markdown.',
    };
  }

  const blocks = trimmed
    .split(/\r?\n\s*(?:-{3,}|\*{3,}|={3,}|_{3,})\s*\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  const scripts = blocks.map(parseBlock).filter((draft): draft is ScriptDraft => Boolean(draft));
  if (scripts.length > 0) {
    return { scripts, format: blocks.length > 1 ? 'blocos' : 'texto' };
  }
  return { scripts: [], format: 'texto', error: 'Não foi possível detectar nenhum script neste conteúdo.' };
}

/** Descrição legível da detecção (1 script vs vários). */
export function describeDetection(parse: ScriptImportParse): string {
  if (parse.error) return parse.error;
  const count = parse.scripts.length;
  if (count === 0) return 'Cole ou carregue um ficheiro para o sistema detectar os scripts.';
  if (count === 1) return '1 script detectado';
  const formatLabel =
    parse.format === 'json'
      ? 'JSON'
      : parse.format === 'blocos'
        ? 'blocos separados'
        : parse.format === 'markdown'
          ? 'markdown'
          : 'texto';
  return `${count} scripts detectados (${formatLabel})`;
}
