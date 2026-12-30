import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, HelpCircle } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { SearchInput } from '../../components/ui/Primitives';
import type { AppModuleId } from '../../types/crm';

interface HelpTopic {
  id: string;
  category:
    | 'Primeiros passos'
    | 'Mercado & Leads'
    | 'Parceiros & Metas'
    | 'Inteligência Comercial'
    | 'Vendas & Propostas'
    | 'Operações & Equipa';
  title: string;
  summary: string;
  howToUse: string[];
  practicalTip: string;
  keywords: string[];
  targetModule: AppModuleId;
  targetLabel: string;
}

const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'help-dashboard',
    category: 'Primeiros passos',
    title: 'Como interpretar o Dashboard e os indicadores principais',
    summary:
      'O Dashboard reúne 9 indicadores de desempenho, alertas de prioridade e gráficos comerciais filtráveis por período.',
    howToUse: [
      'Use o selector de período no topo direito (passe o rato para alternar entre 7 dias, 30 dias, 90 dias ou Tudo).',
      'Clique em qualquer um dos 9 cartões de métricas para abrir directamente o módulo correspondente.',
      'Acompanhe a secção "O QUE MERECE A TUA ATENÇÃO?" para agir sobre leads quentes, oportunidades paradas ou tarefas atrasadas.',
    ],
    practicalTip:
      'Clique em "Analisar Mercado" sempre que registar novos clientes ou vendas para actualizar recomendações e personas.',
    keywords: ['dashboard', 'indicadores', 'kpi', 'graficos', 'periodo', 'atencao', 'analisar'],
    targetModule: 'dashboard',
    targetLabel: 'Ir para Dashboard',
  },
  {
    id: 'help-contacts',
    category: 'Mercado & Leads',
    title: 'Como registar, importar e gerir Contactos (visão 360°)',
    summary:
      'Centralize todas as pessoas com quem a equipa comercial comunica, incluindo importação por CSV, Markdown, Word ou PDF e ficha detalhada de 7 separadores.',
    howToUse: [
      'Clique em "+ Novo Contacto" na página de Contactos ou use o botão "+" no topo direito da aplicação.',
      'Para carregar listas em massa, clique em "Importar Contactos" e carregue um ficheiro CSV, Markdown (.md), Word (.docx) ou PDF com Nome, Email, Telefone e Cargo (ou cole o texto). A pré-análise mostra quantos contactos da lista já estão cadastrados e quantos serão criados.',
      'No mesmo modal escolha o relacionamento da importação (cliente, parceiro, fornecedor…) e marque "Criar uma tarefa para cada contacto" para definir a tarefa a fazer (tipo, título, prioridade e prazo).',
      'Clique em "Detalhes" ou no nome de qualquer contacto para abrir os 7 separadores (Visão geral, Informações profissionais, Histórico, Oportunidades, Tarefas, Perfil comercial e Recomendações).',
    ],
    practicalTip:
      'Na ficha do contacto pode registar uma interacção directa ou convertê-lo em Lead com apenas 1 clique.',
    keywords: ['contactos', 'csv', 'importar', 'excel', 'exportar', 'ficha', 'historico', 'pessoas'],
    targetModule: 'contacts',
    targetLabel: 'Abrir Contactos',
  },
  {
    id: 'help-intelligence',
    category: 'Inteligência Comercial',
    title: 'Como funciona o Motor Nativo de Inteligência Comercial e Aprendizagem',
    summary:
      'Analisa padrões de mercado, sugere recomendações prioritárias e aprende com os resultados reais registados pela equipa.',
    howToUse: [
      'No "Centro de Inteligência", clique em "Executar Motor Nativo" para recalcular recomendações e sugestões.',
      'Em "Análise de mercado", confirme se a amostra de dados já é estatisticamente suficiente e veja os sectores, origens e objecções mais relevantes.',
      'Em "Recomendações", marque cada acção como aplicada (resultado positivo ou neutro) ou ignorada para treinar a priorização futura.',
    ],
    practicalTip:
      'Quando existem poucos registos, o sistema exibe um aviso explícito de suficiência de dados para não induzir conclusões erradas.',
    keywords: ['inteligencia', 'motor', 'mercado', 'padroes', 'recomendacoes', 'aprendizagem', 'sugestoes'],
    targetModule: 'intelligence',
    targetLabel: 'Abrir Centro de Inteligência',
  },
  {
    id: 'help-sales-payments',
    category: 'Vendas & Propostas',
    title: 'Como registar Vendas e Pagamentos Parciais',
    summary:
      'Controle o valor total vendido, os recebimentos parciais por método de pagamento e o saldo ainda por cobrar.',
    howToUse: [
      'Converta uma proposta ou clique em "+ Registar Venda" para lançar uma venda directa.',
      'Para recebimentos por tranches (ex: 50% sinal + 50% entrega), clique em "Registar Pagamento" e indique o montante, data, método e referência.',
      'O sistema actualiza automaticamente o estado da venda para "Pago parcialmente" ou "Totalmente pago" e calcula a dívida pendente.',
    ],
    practicalTip:
      'Todo o histórico de pagamentos fica associado à venda para conferência financeira e exportação nos relatórios Excel.',
    keywords: ['vendas', 'pagamentos', 'parciais', 'saldo', 'divida', 'recebimento', 'multicaixa', 'transferencia'],
    targetModule: 'sales',
    targetLabel: 'Abrir Vendas',
  },
  {
    id: 'help-communication',
    category: 'Operações & Equipa',
    title: 'Como usar Scripts Comerciais, Objecções e Histórico de Interacções',
    summary:
      'Padronize abordagens vencedoras por canal e persona, prepare respostas a objecções e registe cada contacto.',
    howToUse: [
      'Em "Scripts comerciais", filtre por categoria ou canal, copie o texto em 1 clique e registe quando um script gera avanço.',
      'Para adicionar scripts em massa, clique em "Importar Scripts": abre os campos necessários a preencher, com botão "Copiar modelo", "Adicionar script" quando forem vários, e uma zona para importar ficheiro (.csv/.txt/.json) ou colar conteúdo — o sistema deteta se é um só ou vários e preenche os campos.',
      'Em "Gestão de objecções", consulte perguntas de diagnóstico e respostas recomendadas para preço, prazo, confiança ou concorrência.',
      'Em "Histórico de interacções", registe chamadas, reuniões e mensagens indicando o resultado (positivo, neutro, sem resposta ou negativo).',
    ],
    practicalTip:
      'O Centro de Inteligência calcula automaticamente a taxa de conversão de cada script com base nas utilizações e sucessos.',
    keywords: ['scripts', 'objeccoes', 'interaccoes', 'whatsapp', 'email', 'chamada', 'comunicacao'],
    targetModule: 'scripts',
    targetLabel: 'Abrir Scripts Comerciais',
  },
  {
    id: 'help-tasks-calendar-products',
    category: 'Operações & Equipa',
    title: 'Como gerir Tarefas, Agenda mensal e Catálogo de Produtos e Serviços',
    summary:
      'Organize o seguimento diário no calendário comercial e mantenha o catálogo actualizado com preços e margens.',
    howToUse: [
      'Em "Tarefas", filtre por Hoje, Próximos dias ou Atrasadas e marque as tarefas concluídas com um clique.',
      'Em "Agenda", visualize o mês inteiro e clique em qualquer dia para consultar ou agendar um compromisso nessa data.',
      'Em "Produtos e serviços", registe itens por área de negócio com preço base, custo estimado e condições comerciais padrão.',
    ],
    practicalTip:
      'Associar tarefas às oportunidades evita que negócios em negociação fiquem esquecidos.',
    keywords: ['tarefas', 'agenda', 'calendario', 'produtos', 'servicos', 'catalogo', 'margem'],
    targetModule: 'tasks',
    targetLabel: 'Abrir Tarefas',
  },
  {
    id: 'help-admin-rbac-settings',
    category: 'Operações & Equipa',
    title: 'Como configurar o Negócio, Permissões (RBAC) e exportar Relatórios Excel',
    summary:
      'Defina perfis da equipa, personalize os pesos de pontuação de leads e exporte relatórios completos para Excel.',
    howToUse: [
      'Em "Relatórios", escolha o período e clique em "Excel Vendas" ou "Excel Oportunidades" para descarregar as folhas de cálculo.',
      'Em "Utilizadores", convide colaboradores pelo email da conta e ajuste perfil ou permissões individuais.',
      'Em "Configurações", actualize áreas de negócio, moeda, prazo de estagnação e os pesos máximos dos critérios de pontuação.',
    ],
    practicalTip:
      'Todas as alterações sensíveis (permissões, vendas, etapas) ficam registadas no Registo de Auditoria em Administração > Utilizadores.',
    keywords: ['relatorios', 'excel', 'utilizadores', 'permissoes', 'rbac', 'configuracoes', 'pesos', 'auditoria', 'moeda'],
    targetModule: 'settings',
    targetLabel: 'Abrir Configurações',
  },
  {
    id: 'help-unified-relationships',
    category: 'Parceiros & Metas',
    title: 'Como gerir múltiplos relacionamentos sem duplicar contactos (Cliente + Parceiro)',
    summary:
      'Cada pessoa ou empresa mantém um registo único no CRM podendo acumular relacionamentos simultâneos e participar em vários funis sem interferência.',
    howToUse: [
      'Abra a ficha 360° de qualquer contacto e consulte o cartão "Relacionamentos Comerciais" na Visão Geral.',
      'Clique em "+ Adicionar Relacionamento" para associar outro papel (ex: Parceiro Comercial) ao mesmo contacto.',
      'Use o botão "Activar Parceiro" ou acompanhe processos em diferentes funis no separador Oportunidades & Funis.',
    ],
    practicalTip:
      'Pode personalizar novos tipos de relacionamento e estados de parceiro em Administração > Configurações.',
    keywords: ['relacionamentos', 'duplicar', 'cliente', 'parceiro', 'simultaneo', 'activar', 'fornecedor'],
    targetModule: 'contacts',
    targetLabel: 'Abrir Contactos',
  },
  {
    id: 'help-partners-referrals',
    category: 'Parceiros & Metas',
    title: 'Como recrutar parceiros, registar indicações e preservar a atribuição de vendas',
    summary:
      'Controle o ciclo completo de recrutamento, activação, indicações manuais e rastreamento comercial até à venda concretizada.',
    howToUse: [
      'Nos Funis Comerciais, alterne para "Recrutamento de Parceiros" ou "Activação e Desenvolvimento" e avance candidatos pelas etapas configuradas.',
      'No módulo "Parceiros & Indicações", registe indicações manuais associando o cliente ao parceiro indicador sem as contar ainda como venda.',
      'Ao converter uma indicação em oportunidade ou venda, o campo "Parceiro que indicou" preserva a origem mesmo quando outro vendedor fecha o negócio.',
    ],
    practicalTip:
      'O separador "Inteligência e Recrutamento" identifica parceiros registados nunca activados, parceiros inactivos e etapas onde candidatos estagnam.',
    keywords: ['parceiros', 'indicacoes', 'atribuicao', 'recrutamento', 'activacao', 'afiliados', 'origem'],
    targetModule: 'partners',
    targetLabel: 'Abrir Parceiros & Indicações',
  },
  {
    id: 'help-goals-dashboards',
    category: 'Parceiros & Metas',
    title: 'Como definir Metas individuais ou colectivas e usar o Dashboard contextual',
    summary:
      'Crie metas com cálculo automático em tempo real e alterne entre visões por perfil (Administrador, Coordenador de Parceiros, Vendedor).',
    howToUse: [
      'Em "Metas & Desempenho", crie metas para novos parceiros, activações, indicações, oportunidades, vendas, volume ou taxa de conversão.',
      'Escolha o âmbito (Individual, Equipa, Rede de Parceiros ou Global) e o período para acompanhar o progresso automático.',
      'No Dashboard, alterne a visão no topo esquerdo para analisar a carteira individual, a rede de parceiros ou o resultado global.',
    ],
    practicalTip:
      'Gestores e administradores podem definir equipas e supervisores para cada colaborador em Administração > Utilizadores.',
    keywords: ['metas', 'objectivos', 'desempenho', 'equipa', 'dashboard', 'vendedor', 'coordenador'],
    targetModule: 'goals',
    targetLabel: 'Abrir Metas & Desempenho',
  },
];

const CATEGORIES = [
  'Todos',
  'Primeiros passos',
  'Mercado & Leads',
  'Parceiros & Metas',
  'Inteligência Comercial',
  'Vendas & Propostas',
  'Operações & Equipa',
] as const;

export function HelpPage() {
  const { setActiveModule } = useCRM();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Todos');

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HELP_TOPICS.filter((t) => (category === 'Todos' ? true : t.category === category)).filter((t) => {
      if (!q) return true;
      const haystack = `${t.title} ${t.summary} ${t.howToUse.join(' ')} ${t.practicalTip} ${t.keywords.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [search, category]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172B4D] text-white shrink-0">
              <HelpCircle className="h-5 w-5 text-[#F96326]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172B4D]">Central de Ajuda & Guias do Sistema</h2>
              <p className="text-xs text-[#5E6C84]">
                Pesquise qualquer dúvida sobre módulos, fluxos comerciais, pontuação, propostas ou permissões.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-[#6B778C] tabular-nums">
            {filteredTopics.length} tópicos encontrados
          </span>
        </div>

        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Pesquisar dúvida (ex: pontuação, importar csv, pdf, pagamento parcial, funil, persona...)"
          ariaLabel="Pesquisar tópicos de ajuda"
        />

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-[#172B4D] text-white'
                  : 'border border-[#E8EBEF] bg-[#F7F8FA] text-[#5E6C84] hover:text-[#172B4D]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filteredTopics.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E8EBEF] bg-white p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-[#172B4D]">Nenhum tópico encontrado para "{search}".</p>
          <p className="text-xs text-[#5E6C84]">
            Experimente pesquisar por termos como: pontuação, csv, funil, pdf, pagamento, persona ou permissões.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {['pontuação', 'pdf', 'pagamento', 'funil', 'csv', 'persona'].map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => {
                  setCategory('Todos');
                  setSearch(kw);
                }}
                className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-1 text-xs font-medium text-[#172B4D] hover:border-[#F96326]"
              >
                {kw}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredTopics.map((topic) => (
            <article
              key={topic.id}
              className="flex flex-col justify-between rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-[#F96326]">{topic.category}</p>
                    <h3 className="mt-0.5 text-base font-bold text-[#172B4D]">{topic.title}</h3>
                  </div>
                  <BookOpen className="h-4 w-4 text-[#5E6C84] shrink-0 mt-1" />
                </div>

                <p className="text-xs text-[#5E6C84] leading-relaxed">{topic.summary}</p>

                <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3.5 space-y-2">
                  <p className="text-xs font-bold text-[#172B4D]">Como utilizar passo a passo</p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-xs text-[#252A34]">
                    {topic.howToUse.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                <p className="text-xs text-[#5E6C84]">
                  <strong className="font-semibold text-[#172B4D]">Dica prática:</strong> {topic.practicalTip}
                </p>
              </div>

              <div className="border-t border-[#E8EBEF] pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveModule(topic.targetModule)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#172B4D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A6A] transition-colors"
                >
                  <span>{topic.targetLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
