import React, { useMemo, useState } from 'react';
import { ArrowRight, Edit3, Lightbulb, Plus, RefreshCw, Search, Users } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency } from '../../lib/formatters';
import {
  analyzeMarketPatterns,
  analyzePartnerNetwork,
  computeLearningMetrics,
  computeScriptEffectiveness,
} from './engine';
import {
  EmptyState,
  FieldLabel,
  GhostButton,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  inputClassName,
} from '../../components/ui/Primitives';
import { RecommendationDetailModal } from './RecommendationDetailModal';
import type { AppModuleId, IntelligenceRecommendation } from '../../types/crm';

export function IntelligencePages({ modeView }: { modeView: Extract<AppModuleId, 'intelligence' | 'market_analysis' | 'recommendations'> }) {
  const {
    dataset,
    can,
    runIntelligenceRefresh,
    setSelectedContactId,
    setActiveModule,
  } = useCRM();

  const [refreshing, setRefreshing] = useState(false);
  const [selectedRecommendation, setSelectedRecommendation] = useState<IntelligenceRecommendation | null>(null);

  const patterns = useMemo(() => {
    if (!dataset) return null;
    return analyzeMarketPatterns({
      contacts: dataset.contacts,
      referrals: dataset.referrals,
      sales: dataset.sales,
      objections: dataset.objections,
    });
  }, [dataset]);

  const learning = useMemo(() => {
    if (!dataset) return null;
    return computeLearningMetrics(dataset.recommendations);
  }, [dataset]);

  const scriptStats = useMemo(() => {
    if (!dataset) return [];
    return computeScriptEffectiveness(dataset.scripts);
  }, [dataset]);

  const partnerNetwork = useMemo(() => {
    if (!dataset) return null;
    return analyzePartnerNetwork({
      contacts: dataset.contacts,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      sales: dataset.sales,
      logs: dataset.communicationLogs,
    });
  }, [dataset]);

  if (!dataset || !patterns || !learning || !partnerNetwork) return null;

  const currency = dataset.workspace.currency;

  const handleRunEngine = async () => {
    setRefreshing(true);
    try {
      await runIntelligenceRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  if (modeView === 'recommendations') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Recomendações Comerciais"
          subtitle="Acções geradas pelo motor nativo com registo de execução e aprendizagem por resultados."
          actions={can('intelligence.manage') ? (
            <PrimaryButton onClick={() => void handleRunEngine()} disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Actualizar Recomendações
            </PrimaryButton>
          ) : null}
        />
        {dataset.recommendations.length === 0 ? (
          can('intelligence.manage') ? (
            <EmptyState
              title="Sem recomendações pendentes"
              description="Execute a análise para que o motor actualize as recomendações da sua área de acesso."
              actionLabel="Executar Análise Agora"
              onAction={() => void handleRunEngine()}
            />
          ) : (
            <EmptyState
              title="Sem recomendações pendentes"
              description="Não existem recomendações pendentes para os registos a que tem acesso."
            />
          )
        ) : (
          <div className="divide-y divide-[#E8EBEF] rounded-xl border border-[#E8EBEF] bg-white">
            {dataset.recommendations.map((rec) => (
              <div
                key={rec.id}
                role="button"
                tabIndex={0}
                aria-label={`Ver detalhes de ${rec.title}`}
                onClick={() => setSelectedRecommendation(rec)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedRecommendation(rec);
                  }
                }}
                className="flex cursor-pointer flex-col gap-4 p-5 transition-colors hover:bg-[#F7F8FA] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`font-semibold ${rec.priority === 'alta' ? 'text-[#F96326]' : 'text-[#172B4D]'}`}>
                      Prioridade {rec.priority}
                    </span>
                    <span className="text-[#C1C7D0]">·</span>
                    <span className="capitalize text-[#5E6C84]">Estado: {rec.status}</span>
                    {rec.outcome && (
                      <>
                        <span className="text-[#C1C7D0]">·</span>
                        <span className="font-medium text-[#16A34A]">Resultado: {rec.outcome}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#172B4D]">{rec.title}</h3>
                  <p className="text-xs text-[#5E6C84]">{rec.reason}</p>
                  <p className="text-xs font-medium text-[#172B4D]">Sugestão: {rec.suggestedAction}</p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#F96326]">
                  Detalhes
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </div>
            ))}
          </div>
        )}
        <RecommendationDetailModal
          recommendation={selectedRecommendation}
          onClose={() => setSelectedRecommendation(null)}
        />
      </div>
    );
  }

  if (modeView === 'market_analysis') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Análise de Mercado"
          subtitle="Padrões estatísticos reais de conversão, ticket médio, origens e objecções."
        />

        {!patterns.hasSufficientData && (
          <div className="rounded-xl border border-[#F96326]/40 bg-[#FFF8F5] p-4 text-sm text-[#252A34]">
            <strong className="font-semibold text-[#F96326]">Aviso de suficiência de dados:</strong>{' '}
            {patterns.insufficiencyReason} Os quadros abaixo apresentam apenas os registos actuais sem extrapolações.
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
            <p className="text-xs text-[#5E6C84]">Ticket Médio das Vendas</p>
            <p className="mt-1 text-2xl font-bold text-[#172B4D] tabular-nums">
              {formatCurrency(patterns.averageSaleValue, currency)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
            <p className="text-xs text-[#5E6C84]">Taxa de Conversão Global</p>
            <p className="mt-1 text-2xl font-bold text-[#F96326] tabular-nums">{patterns.overallConversionRate}%</p>
          </div>
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
            <p className="text-xs text-[#5E6C84]">Amostra Analisada</p>
            <p className="mt-1 text-sm font-semibold text-[#172B4D] tabular-nums">
              {patterns.sampleSummary.contacts} contactos · {patterns.sampleSummary.wonReferrals} indicações ganhas · {patterns.sampleSummary.sales} vendas
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
            <h3 className="text-sm font-bold text-[#172B4D] mb-3">Sectores com Maior Conversão e Receita</h3>
            {patterns.topSectors.length === 0 ? (
              <p className="text-xs text-[#5E6C84]">Sem dados por sector ainda.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E8EBEF] text-[#5E6C84]">
                  <tr>
                    <th className="py-2">Sector</th>
                    <th className="py-2 text-right">Contactos</th>
                    <th className="py-2 text-right">Conversão</th>
                    <th className="py-2 text-right">Receita</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EBEF]">
                  {patterns.topSectors.map((s) => (
                    <tr key={s.sector}>
                      <td className="py-2.5 font-medium text-[#172B4D]">{s.sector}</td>
                      <td className="py-2.5 text-right tabular-nums">{s.totalContacts}</td>
                      <td className="py-2.5 text-right tabular-nums font-semibold text-[#F96326]">{s.conversionRate}%</td>
                      <td className="py-2.5 text-right tabular-nums">{formatCurrency(s.revenue, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
            <h3 className="text-sm font-bold text-[#172B4D] mb-3">Origem dos Melhores Clientes</h3>
            {patterns.topSources.length === 0 ? (
              <p className="text-xs text-[#5E6C84]">Sem origens registadas.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E8EBEF] text-[#5E6C84]">
                  <tr>
                    <th className="py-2">Origem</th>
                    <th className="py-2 text-right">Contactos</th>
                    <th className="py-2 text-right">Vendas</th>
                    <th className="py-2 text-right">Taxa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EBEF]">
                  {patterns.topSources.map((src) => (
                    <tr key={src.source}>
                      <td className="py-2.5 font-medium text-[#172B4D]">{src.source}</td>
                      <td className="py-2.5 text-right tabular-nums">{src.contactsCount}</td>
                      <td className="py-2.5 text-right tabular-nums">{src.salesCount}</td>
                      <td className="py-2.5 text-right tabular-nums font-semibold text-[#172B4D]">{src.conversionRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
            <h3 className="text-sm font-bold text-[#172B4D] mb-3">Produtos & Serviços Mais Vendidos</h3>
            {patterns.topProducts.length === 0 ? (
              <p className="text-xs text-[#5E6C84]">Nenhuma venda registada.</p>
            ) : (
              <div className="divide-y divide-[#E8EBEF] text-xs">
                {patterns.topProducts.map((pr) => (
                  <div key={pr.name} className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-[#172B4D]">{pr.name} ({pr.unitsSold} un.)</span>
                    <span className="font-mono-num font-semibold">{formatCurrency(pr.revenue, currency)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
            <h3 className="text-sm font-bold text-[#172B4D] mb-3">Objecções Frequentes & Motivos de Perda</h3>
            <div className="space-y-2 text-xs">
              {patterns.topObjections.map((ob, i) => (
                <div key={i} className="flex items-center justify-between border-b border-[#E8EBEF] pb-2">
                  <span className="text-[#252A34]"><strong>{ob.category}:</strong> {ob.description}</span>
                  <span className="tabular-nums text-[#5E6C84] shrink-0 ml-2">{ob.usageCount}x · {ob.successRate}% superada</span>
                </div>
              ))}
              {patterns.lossReasons.map((lr, i) => (
                <div key={`lr-${i}`} className="flex items-center justify-between pt-1 text-[#DC2626]">
                  <span>Motivo de perda: {lr.reason}</span>
                  <span className="tabular-nums font-semibold">{lr.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#172B4D]">Desempenho da Rede de Parceiros & Recrutamento</h3>
              <GhostButton onClick={() => setActiveModule('partners')}>Abrir módulo de Parceiros</GhostButton>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[#5E6C84]">Parceiros activos / produtivos</p>
                <p className="mt-1 text-base font-bold text-[#172B4D] tabular-nums">
                  {partnerNetwork.activePartners} / {partnerNetwork.productivePartners}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[#5E6C84]">Sem activação / Inactivos</p>
                <p className="mt-1 text-base font-bold text-[#F96326] tabular-nums">
                  {partnerNetwork.neverActivatedPartners.length} / {partnerNetwork.becameInactivePartners.length}
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[#5E6C84]">Eficiência recrutamento</p>
                <p className="mt-1 text-base font-bold text-[#172B4D] tabular-nums">
                  {partnerNetwork.recruitmentFunnel.efficiencyRate}% ({partnerNetwork.recruitmentFunnel.dropOffStageName || 'Equilibrado'})
                </p>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <p className="text-[#5E6C84]">Receita parceiros (30d vs ant.)</p>
                <p className="mt-1 text-sm font-bold text-[#172B4D] tabular-nums">
                  {formatCurrency(partnerNetwork.periodComparison.currentPartnerRevenue, currency)}{' '}
                  <span className="text-[#F96326]">
                    ({partnerNetwork.periodComparison.revenueDeltaPct >= 0 ? '+' : ''}
                    {partnerNetwork.periodComparison.revenueDeltaPct}%)
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Centro de Inteligência (Visão unificada dos 5 motores nativos)
  return (
    <div className="space-y-6">
      <PageHeader
        title="Centro de Inteligência Comercial"
        subtitle="Motor nativo autónomo composto por análise de padrões, recomendações, scripts e aprendizagem."
        actions={can('intelligence.manage') ? (
          <PrimaryButton onClick={() => void handleRunEngine()} disabled={refreshing}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Executar Motor Nativo
          </PrimaryButton>
        ) : null}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
          <p className="text-xs text-[#5E6C84]">1. Contactos Analisados</p>
          <p className="mt-1 text-2xl font-bold text-[#172B4D] tabular-nums">
            {patterns.sampleSummary.contacts}
          </p>
          <p className="mt-1 text-xs text-[#6B778C]">{patterns.sampleSummary.sales} vendas · {patterns.sampleSummary.referrals} indicações</p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
          <p className="text-xs text-[#5E6C84]">2. Padrões & Conversão</p>
          <p className="mt-1 text-2xl font-bold text-[#172B4D] tabular-nums">{patterns.overallConversionRate}%</p>
          <p className="mt-1 text-xs text-[#6B778C]">
            {patterns.hasSufficientData ? 'Amostra estatística válida' : 'A aguardar mais dados'}
          </p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
          <p className="text-xs text-[#5E6C84]">3. Scripts & Objectações</p>
          <p className="mt-1 text-2xl font-bold text-[#172B4D] tabular-nums">
            {dataset.scripts.length} / {dataset.objections.length}
          </p>
          <p className="mt-1 text-xs text-[#6B778C]">Guias de abordagem e objecções registadas</p>
        </div>
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-5">
          <p className="text-xs text-[#5E6C84]">5. Aprendizagem por Resultados</p>
          <p className="mt-1 text-2xl font-bold text-[#F96326] tabular-nums">{learning.successRate}%</p>
          <p className="mt-1 text-xs text-[#6B778C]">
            {learning.appliedCount} aplicadas · {learning.positiveOutcomes} resultados positivos
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
              <Lightbulb className="h-4 w-4 text-[#F96326]" />
              Aprendizagem sobre Recomendações Executadas
            </h2>
            <GhostButton onClick={() => setActiveModule('recommendations')}>Ver fila</GhostButton>
          </div>
          {learning.byType.length === 0 ? (
            <p className="text-xs text-[#5E6C84]">
              Aplique recomendações e registe o resultado obtido para o motor calibrar prioridades futuras.
            </p>
          ) : (
            <div className="divide-y divide-[#E8EBEF] text-xs">
              {learning.byType.map((item) => (
                <div key={item.recType} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-[#172B4D]">{item.recType}</span>
                  <span className="tabular-nums text-[#5E6C84]">
                    {item.positive}/{item.total} positivos ({item.effectivenessRate}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B4D]">
              <Users className="h-4 w-4 text-[#172B4D]" />
              Eficácia dos Scripts Comerciais
            </h2>
            <GhostButton onClick={() => setActiveModule('scripts')}>Biblioteca</GhostButton>
          </div>
          {scriptStats.length === 0 ? (
            <p className="text-xs text-[#5E6C84]">Sem scripts avaliados ainda.</p>
          ) : (
            <div className="divide-y divide-[#E8EBEF] text-xs">
              {scriptStats.slice(0, 5).map((sc) => (
                <div key={sc.id} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-[#172B4D]">{sc.title}</span>
                  <span className="tabular-nums font-semibold text-[#F96326]">
                    {sc.conversionRate}% ({sc.successCount}/{sc.usageCount} usos)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B4D]">Inteligência da Rede de Parceiros & Recrutamento</h2>
            <GhostButton onClick={() => setActiveModule('partners')}>Ver análise completa</GhostButton>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 space-y-1">
              <p className="font-bold text-[#172B4D]">Alertas de Activação & Retenção</p>
              <p className="text-[#5E6C84]">
                Registados sem activação: <strong className="text-[#F96326]">{partnerNetwork.neverActivatedPartners.length}</strong>
              </p>
              <p className="text-[#5E6C84]">
                Parceiros inactivos: <strong className="text-[#172B4D]">{partnerNetwork.becameInactivePartners.length}</strong>
              </p>
            </div>
            <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 space-y-1">
              <p className="font-bold text-[#172B4D]">Mais Indicadores vs. Mais Conversores</p>
              <p className="text-[#5E6C84]">
                Top indicações: <strong className="text-[#172B4D]">{partnerNetwork.topReferrers[0]?.contact.fullName ?? '—'}</strong>
                {partnerNetwork.topReferrers[0] ? ` (${partnerNetwork.topReferrers[0].referredClients})` : ''}
              </p>
              <p className="text-[#5E6C84]">
                Melhor conversão: <strong className="text-[#0F9D58]">{partnerNetwork.topConverters[0]?.contact.fullName ?? '—'}</strong>
                {partnerNetwork.topConverters[0] ? ` (${partnerNetwork.topConverters[0].conversionRate}%)` : ''}
              </p>
            </div>
            <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 space-y-1">
              <p className="font-bold text-[#172B4D]">Funil de Recrutamento</p>
              <p className="text-[#5E6C84]">
                Eficiência: <strong className="text-[#172B4D]">{partnerNetwork.recruitmentFunnel.efficiencyRate}%</strong> ({partnerNetwork.recruitmentFunnel.wonCount}/{partnerNetwork.recruitmentFunnel.totalProcesses})
              </p>
              <p className="text-[#5E6C84]">
                Etapa de retenção: <strong className="text-[#F96326]">{partnerNetwork.recruitmentFunnel.dropOffStageName ?? 'Sem bloqueio'}</strong>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
