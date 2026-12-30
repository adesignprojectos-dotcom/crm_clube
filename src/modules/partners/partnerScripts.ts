import type { Script } from '../../types/crm';

/** Palavras-chave que identificam um script da página Comunicação → Scripts aplicável a parceiros. */
const PARTNER_KEYWORDS = ['parceir', 'parceria', 'clube de parceiros', 'inscri', 'onboarding'];

type MessageVars = {
  /** Nome completo do contacto. */
  nome: string;
  /** Primeiro nome do contacto. */
  primeiroNome: string;
  /** Nome do responsável/owner. */
  responsavel: string;
  /** Estado actual da parceria (ex.: Registado). */
  estado: string;
  /** Etapa actual da jornada do parceiro. */
  etapa: string;
  empresa: string;
  sector: string;
};

/** Scripts não arquivados que falem de parceiros/inscrições (página de Scripts). */
export function selectPartnerScripts(scripts: Script[]): Script[] {
  return scripts.filter((script) => {
    if (script.archived) return false;
    const haystack = `${script.title} ${script.category} ${script.objective} ${script.usageContext}`.toLowerCase();
    return PARTNER_KEYWORDS.some((keyword) => haystack.includes(keyword));
  });
}

/**
 * Preenche os placeholders dos scripts (`{{nome}}`, `{{empresa}}`, `{{sector}}`, …).
 * Placeholders desconhecidos são mantidos para o utilizador os ver no modal.
 */
export function renderPartnerScript(message: string, vars: MessageVars): string {
  const values: Record<string, string> = {
    nome: vars.nome,
    primeiro_nome: vars.primeiroNome,
    primeiroNome: vars.primeiroNome,
    responsavel: vars.responsavel,
    owner: vars.responsavel,
    estado: vars.estado,
    etapa: vars.etapa,
    empresa: vars.empresa,
    sector: vars.sector,
    cargo: '',
  };
  return message.replace(/\{\{\s*([\w]+)\s*\}\}/g, (token, key: string) => values[key] || token);
}
