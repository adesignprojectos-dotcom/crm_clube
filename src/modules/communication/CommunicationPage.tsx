import React, { useMemo, useState } from 'react';
import { Archive, Copy, Edit3, Plus, Upload } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatDatePT } from '../../lib/formatters';
import { describeDetection, parseScriptsText, type ScriptDraft } from '../../lib/scriptImport';
import {
  EmptyState,
  FieldLabel,
  GhostButton,
  Modal,
  PageHeader,
  PrimaryButton,
  SearchInput,
  inputClassName,
} from '../../components/ui/Primitives';
import { getWorkspaceChannels, getWorkspaceRelationshipTypes } from '../intelligence/engine';
import type { AppModuleId, Objection, Script } from '../../types/crm';

const SCRIPT_CATEGORIES = [
  'Primeiro contacto',
  'Apresentação institucional',
  'WhatsApp',
  'Telefone',
  'Email',
  'Seguimento',
  'Recuperação de contactos',
  'Apresentação de propostas',
  'Negociação',
  'Fecho',
];

const OBJECTION_CATEGORIES = ['Preço', 'Tempo', 'Necessidade', 'Confiança', 'Concorrência', 'Decisão', 'Prioridade'];

const EMPTY_SCRIPT_DRAFT: ScriptDraft = {
  title: '',
  category: 'Primeiro contacto',
  objective: '',
  channel: 'WhatsApp',
  usageContext: '',
  message: '',
  argumentsList: '',
  recommendedNextStep: '',
};

const SCRIPT_FIELD_MODEL = [
  'Título: ',
  'Categoria: ',
  'Canal: ',
  'Objectivo: ',
  'Contexto de uso: ',
  'Mensagem: ',
  'Argumentos (1 por linha): ',
  'Próximo passo: ',
].join('\n');

export function CommunicationPage({ modeView }: { modeView: Extract<AppModuleId, 'scripts' | 'objections' | 'interactions'> }) {
  const { dataset, can, createScript, createScripts, updateScript, createObjection, updateObjection, logCommunication, notify } = useCRM();
  const workspaceChannels = getWorkspaceChannels(dataset?.workspace);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [scriptModal, setScriptModal] = useState(false);
  const [editingScript, setEditingScript] = useState<Script | null>(null);
  const [objModal, setObjModal] = useState(false);
  const [editingObj, setEditingObj] = useState<Objection | null>(null);
  const [logModal, setLogModal] = useState(false);

  // Importação de scripts: modal com os campos necessários a preencher (um ou vários).
  const [scriptImportOpen, setScriptImportOpen] = useState(false);
  const [scriptDrafts, setScriptDrafts] = useState<ScriptDraft[]>([{ ...EMPTY_SCRIPT_DRAFT }]);
  // Conteúdo importado/colado na zona de importação do modal.
  const [importText, setImportText] = useState('');

  const [scriptForm, setScriptForm] = useState({
    title: '',
    category: 'Primeiro contacto',
    objective: '',
    channel: 'WhatsApp',
    usageContext: '',
    message: '',
    argumentsList: '',
    recommendedNextStep: '',
  });

  const [objForm, setObjForm] = useState({
    category: 'Preço',
    description: '',
    possibleReason: '',
    diagnosticQuestions: '',
    recommendedResponse: '',
    argumentsList: '',
    nextStep: '',
    productId: '',
    stageName: 'Negociação',
  });

  const [logForm, setLogForm] = useState({
    contactId: '',
    relationshipId: '',
    referralId: '',
    channel: 'WhatsApp',
    direction: 'saida' as 'saida' | 'entrada',
    subject: '',
    summary: '',
    outcome: 'positivo' as 'positivo' | 'neutro' | 'sem_resposta' | 'negativo',
  });

  const scripts = useMemo(() => {
    if (!dataset) return [];
    const q = search.trim().toLowerCase();
    return dataset.scripts
      .filter((s) => !s.archived)
      .filter((s) => (!categoryFilter ? true : s.category === categoryFilter))
      .filter((s) => (!q ? true : `${s.title} ${s.message} ${s.objective}`.toLowerCase().includes(q)));
  }, [dataset, search, categoryFilter]);

  const objections = useMemo(() => {
    if (!dataset) return [];
    const q = search.trim().toLowerCase();
    return dataset.objections
      .filter((o) => (!categoryFilter ? true : o.category === categoryFilter))
      .filter((o) => (!q ? true : `${o.description} ${o.recommendedResponse}`.toLowerCase().includes(q)));
  }, [dataset, search, categoryFilter]);

  const importParse = useMemo(() => parseScriptsText(importText), [importText]);

  if (!dataset) return null;

  if (modeView === 'interactions') {
    const relTypeLabels = Object.fromEntries(
      getWorkspaceRelationshipTypes(dataset.workspace).map((r) => [r.key, r.label])
    );
    return (
      <div className="space-y-6">
        <PageHeader
          title="Histórico de Interacções"
          subtitle="Registo cronológico de contactos efectuados, canais e resultados obtidos."
          actions={
            <PrimaryButton
              onClick={() => {
                setLogForm({
                  contactId: dataset.contacts[0]?.id || '',
                  relationshipId: '',
                  referralId: '',
                  channel: 'WhatsApp',
                  direction: 'saida',
                  subject: '',
                  summary: '',
                  outcome: 'positivo',
                });
                setLogModal(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Registar Interacção
            </PrimaryButton>
          }
        />

        {dataset.communicationLogs.length === 0 ? (
          <EmptyState
            title="Sem interacções registadas"
            description="Registe chamadas, mensagens WhatsApp, emails e reuniões para alimentar a inteligência comercial."
            actionLabel="Registar Primeira Interacção"
            onAction={() => setLogModal(true)}
          />
        ) : (
          <div className="divide-y divide-[#E8EBEF] rounded-xl border border-[#E8EBEF] bg-white">
            {dataset.communicationLogs.map((log) => {
              const contact = dataset.contacts.find((c) => c.id === log.contactId);
              const rel = log.relationshipId
                ? dataset.contactRelationships.find((r) => r.id === log.relationshipId)
                : undefined;
              const ref = log.referralId
                ? dataset.referrals.find((r) => r.id === log.referralId)
                : undefined;
              const refClient = ref ? dataset.contacts.find((c) => c.id === ref.clientContactId) : undefined;
              return (
                <div key={log.id} className="p-4 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#172B4D]">
                      {contact?.fullName || 'Contacto geral'} · {log.channel} ({log.direction})
                      {rel ? ` · ${relTypeLabels[rel.relationshipType] ?? rel.relationshipType}` : ''}
                      {ref ? ` · Indicação: ${refClient?.fullName ?? ref.id}` : ''}
                    </span>
                    <span className="text-[#5E6C84] tabular-nums">
                      Resultado: <strong className="text-[#F96326]">{log.outcome}</strong> · {formatDatePT(log.occurredAt)}
                    </span>
                  </div>
                  {log.subject && <p className="text-sm font-medium text-[#172B4D]">{log.subject}</p>}
                  <p className="text-xs text-[#5E6C84]">{log.summary}</p>
                </div>
              );
            })}
          </div>
        )}

        <Modal open={logModal} onClose={() => setLogModal(false)} title="Registar Interacção">
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await logCommunication({
                ...logForm,
                relationshipId: logForm.relationshipId || null,
                referralId: logForm.referralId || null,
              });
              setLogModal(false);
            }}
          >
            <div>
              <FieldLabel>Contacto</FieldLabel>
              <select
                className={inputClassName}
                value={logForm.contactId}
                onChange={(e) => setLogForm({ ...logForm, contactId: e.target.value, relationshipId: '' })}
              >
                <option value="">Geral...</option>
                {dataset.contacts.map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>Relacionamento (opcional)</FieldLabel>
                <select
                  className={inputClassName}
                  value={logForm.relationshipId}
                  onChange={(e) => setLogForm({ ...logForm, relationshipId: e.target.value })}
                >
                  <option value="">Contacto geral</option>
                  {dataset.contactRelationships
                    .filter((r) => !logForm.contactId || r.contactId === logForm.contactId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {relTypeLabels[r.relationshipType] ?? r.relationshipType} ({r.status})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <FieldLabel>Indicação associada (opcional)</FieldLabel>
                <select
                  className={inputClassName}
                  value={logForm.referralId}
                  onChange={(e) => setLogForm({ ...logForm, referralId: e.target.value })}
                >
                  <option value="">Nenhuma</option>
                  {dataset.referrals.map((ref) => {
                    const partner = dataset.contacts.find((c) => c.id === ref.partnerContactId);
                    const client = dataset.contacts.find((c) => c.id === ref.clientContactId);
                    return (
                      <option key={ref.id} value={ref.id}>
                        {client?.fullName ?? 'Cliente'} (por {partner?.fullName ?? 'Parceiro'})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Canal</FieldLabel>
                <select className={inputClassName} value={logForm.channel} onChange={(e) => setLogForm({ ...logForm, channel: e.target.value })}>
                  {Array.from(new Set([...workspaceChannels, logForm.channel])).map((ch) => (
                    <option key={ch} value={ch}>{ch}</option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Resultado</FieldLabel>
                <select className={inputClassName} value={logForm.outcome} onChange={(e) => setLogForm({ ...logForm, outcome: e.target.value as typeof logForm.outcome })}>
                  <option value="positivo">Positivo</option>
                  <option value="neutro">Neutro</option>
                  <option value="sem_resposta">Sem resposta</option>
                  <option value="negativo">Negativo</option>
                </select>
              </div>
            </div>
            <div>
              <FieldLabel>Assunto</FieldLabel>
              <input className={inputClassName} value={logForm.subject} onChange={(e) => setLogForm({ ...logForm, subject: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Resumo</FieldLabel>
              <textarea required rows={3} className={inputClassName} value={logForm.summary} onChange={(e) => setLogForm({ ...logForm, summary: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <GhostButton onClick={() => setLogModal(false)}>Cancelar</GhostButton>
              <PrimaryButton type="submit">Guardar</PrimaryButton>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  if (modeView === 'objections') {
    const openNewObj = () => {
      setEditingObj(null);
      setObjForm({
        category: 'Preço',
        description: '',
        possibleReason: '',
        diagnosticQuestions: '',
        recommendedResponse: '',
        argumentsList: '',
        nextStep: '',
        productId: '',
        stageName: 'Negociação',
      });
      setObjModal(true);
    };

    const openEditObj = (obj: Objection) => {
      setEditingObj(obj);
      setObjForm({
        category: obj.category,
        description: obj.description,
        possibleReason: obj.possibleReason,
        diagnosticQuestions: obj.diagnosticQuestions.join('\n'),
        recommendedResponse: obj.recommendedResponse,
        argumentsList: obj.argumentsList.join('\n'),
        nextStep: obj.nextStep,
        productId: obj.productId || '',
        stageName: obj.stageName || '',
      });
      setObjModal(true);
    };

    return (
      <div className="space-y-6">
        <PageHeader
          title="Gestão de Objecções"
          subtitle="Respostas estruturadas, perguntas de diagnóstico e argumentos para cada barreira de compra."
          actions={
            can('contacts.create') && (
              <PrimaryButton onClick={openNewObj}>
                <Plus className="h-4 w-4" />
                Nova Objecção
              </PrimaryButton>
            )
          }
        />

        <div className="flex flex-wrap items-center gap-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Pesquisar objecções ou respostas..." />
          <select
            aria-label="Filtrar categoria de objecção"
            className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">Todas as categorias</option>
            {OBJECTION_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {objections.length === 0 ? (
          <EmptyState
            title="Nenhuma objecção registada"
            description="Documente as objecções mais comuns de preço, tempo ou decisão com perguntas de diagnóstico."
            actionLabel="Registar Primeira Objecção"
            onAction={openNewObj}
          />
        ) : (
          <div className="space-y-4">
            {objections.map((obj) => {
              const linkedProd = obj.productId ? dataset.products.find((p) => p.id === obj.productId) : null;
              return (
                <div key={obj.id} className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F96326]">
                      {obj.category}
                      {obj.stageName ? ` · Etapa: ${obj.stageName}` : ''}
                      {linkedProd ? ` · ${linkedProd.name}` : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#6B778C] tabular-nums">
                        Usada {obj.usageCount}x · {obj.usageCount > 0 ? Math.round((obj.successCount / obj.usageCount) * 100) : 0}% superação
                      </span>
                      {can('contacts.edit') && (
                        <button
                          type="button"
                          aria-label={`Editar objecção ${obj.description}`}
                          onClick={() => openEditObj(obj)}
                          className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#F7F8FA] hover:text-[#172B4D]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-[#172B4D]">“{obj.description}”</h3>
                  {obj.possibleReason && (
                    <p className="text-xs text-[#5E6C84]"><strong>Possível motivo real:</strong> {obj.possibleReason}</p>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[#E8EBEF] pt-3 text-xs">
                    <div>
                      <p className="font-bold text-[#172B4D] mb-1">Perguntas de diagnóstico</p>
                      <ul className="list-disc pl-4 space-y-1 text-[#5E6C84]">
                        {obj.diagnosticQuestions.map((q, i) => <li key={i}>{q}</li>)}
                      </ul>
                      {obj.argumentsList.length > 0 && (
                        <>
                          <p className="font-bold text-[#172B4D] mt-3 mb-1">Argumentos-chave</p>
                          <ul className="list-disc pl-4 space-y-1 text-[#5E6C84]">
                            {obj.argumentsList.map((arg, i) => <li key={i}>{arg}</li>)}
                          </ul>
                        </>
                      )}
                    </div>
                    <div>
                      <p className="font-bold text-[#172B4D] mb-1">Resposta recomendada</p>
                      <p className="text-[#252A34]">{obj.recommendedResponse}</p>
                      {obj.nextStep && (
                        <p className="mt-2 font-semibold text-[#F96326]">Próximo passo: {obj.nextStep}</p>
                      )}
                    </div>
                  </div>
                  {can('contacts.edit') && (
                    <div className="flex flex-wrap justify-end gap-2 border-t border-[#E8EBEF] pt-3">
                      <button
                        type="button"
                        onClick={() => void updateObjection(obj.id, { usageCount: obj.usageCount + 1 })}
                        className="rounded border border-[#E8EBEF] px-2.5 py-1 text-[11px] font-medium text-[#5E6C84] hover:bg-[#F7F8FA]"
                      >
                        Registar Uso
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateObjection(obj.id, {
                            usageCount: obj.usageCount + 1,
                            successCount: obj.successCount + 1,
                          })
                        }
                        className="rounded border border-[#E8EBEF] px-2.5 py-1 text-[11px] font-medium text-[#16A34A] hover:bg-[#F7F8FA]"
                      >
                        Objecção Superada
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <Modal
          open={objModal}
          onClose={() => setObjModal(false)}
          title={editingObj ? 'Editar Objecção Comercial' : 'Registar Objecção Comercial'}
          wide
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const payload = {
                category: objForm.category,
                description: objForm.description,
                possibleReason: objForm.possibleReason,
                diagnosticQuestions: objForm.diagnosticQuestions.split('\n').map((s) => s.trim()).filter(Boolean),
                recommendedResponse: objForm.recommendedResponse,
                argumentsList: objForm.argumentsList.split('\n').map((s) => s.trim()).filter(Boolean),
                nextStep: objForm.nextStep,
                productId: objForm.productId || null,
                stageName: objForm.stageName,
              };
              if (editingObj) {
                await updateObjection(editingObj.id, payload);
              } else {
                await createObjection(payload);
              }
              setObjModal(false);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Categoria</FieldLabel>
                <select className={inputClassName} value={objForm.category} onChange={(e) => setObjForm({ ...objForm, category: e.target.value })}>
                  {OBJECTION_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <FieldLabel>Etapa habitual</FieldLabel>
                <input className={inputClassName} value={objForm.stageName} onChange={(e) => setObjForm({ ...objForm, stageName: e.target.value })} />
              </div>
              <div>
                <FieldLabel>Produto / Serviço associado</FieldLabel>
                <select className={inputClassName} value={objForm.productId} onChange={(e) => setObjForm({ ...objForm, productId: e.target.value })}>
                  <option value="">Geral (qualquer produto)</option>
                  {dataset.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <FieldLabel required>Objecção do cliente</FieldLabel>
              <input required className={inputClassName} value={objForm.description} onChange={(e) => setObjForm({ ...objForm, description: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Possível motivo subjacente</FieldLabel>
              <input className={inputClassName} value={objForm.possibleReason} onChange={(e) => setObjForm({ ...objForm, possibleReason: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel>Perguntas de diagnóstico (1 por linha)</FieldLabel>
                <textarea rows={2} className={inputClassName} value={objForm.diagnosticQuestions} onChange={(e) => setObjForm({ ...objForm, diagnosticQuestions: e.target.value })} />
              </div>
              <div>
                <FieldLabel>Argumentos de apoio (1 por linha)</FieldLabel>
                <textarea rows={2} className={inputClassName} value={objForm.argumentsList} onChange={(e) => setObjForm({ ...objForm, argumentsList: e.target.value })} />
              </div>
            </div>
            <div>
              <FieldLabel required>Resposta recomendada</FieldLabel>
              <textarea required rows={3} className={inputClassName} value={objForm.recommendedResponse} onChange={(e) => setObjForm({ ...objForm, recommendedResponse: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Próximo passo recomendado</FieldLabel>
              <input className={inputClassName} value={objForm.nextStep} onChange={(e) => setObjForm({ ...objForm, nextStep: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <GhostButton onClick={() => setObjModal(false)}>Cancelar</GhostButton>
              <PrimaryButton type="submit">{editingObj ? 'Guardar Alterações' : 'Guardar Objecção'}</PrimaryButton>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Biblioteca de Scripts Comerciais
  const openNewScript = () => {
    setEditingScript(null);
    setScriptForm({
      title: '',
      category: 'Primeiro contacto',
      objective: '',
      channel: 'WhatsApp',
      usageContext: '',
      message: '',
      argumentsList: '',
      recommendedNextStep: '',
    });
    setScriptModal(true);
  };

  const openEditScript = (sc: Script) => {
    setEditingScript(sc);
    setScriptForm({
      title: sc.title,
      category: sc.category,
      objective: sc.objective,
      channel: sc.channel,
      usageContext: sc.usageContext,
      message: sc.message,
      argumentsList: sc.argumentsList.join('\n'),
      recommendedNextStep: sc.recommendedNextStep,
    });
    setScriptModal(true);
  };

  const openScriptImport = () => {
    setScriptDrafts([{ ...EMPTY_SCRIPT_DRAFT }]);
    setScriptImportOpen(true);
  };

  const closeScriptImport = () => {
    setScriptImportOpen(false);
    setImportText('');
    setScriptDrafts([{ ...EMPTY_SCRIPT_DRAFT }]);
  };

  /** Adiciona mais um conjunto de campos (quando são vários scripts). */
  const addDraft = () => setScriptDrafts((list) => [...list, { ...EMPTY_SCRIPT_DRAFT }]);

  /** Copia para a área de transferência a estrutura dos campos necessários. */
  const copyFieldModel = async () => {
    try {
      await navigator.clipboard?.writeText(SCRIPT_FIELD_MODEL);
      notify('info', 'Modelo dos campos copiado — preencha e use onde precisar.');
    } catch {
      notify('error', 'Não foi possível copiar o modelo neste navegador.');
    }
  };

  /** Preenche os cartões de campos com os scripts detectados no conteúdo importado/colado. */
  const applyDetectedScripts = () => {
    if (importParse.scripts.length === 0) {
      notify('error', importParse.error || 'Cole ou carregue o conteúdo dos scripts para continuar.');
      return;
    }
    setScriptDrafts(importParse.scripts);
    notify(
      'info',
      `${importParse.scripts.length} script${importParse.scripts.length === 1 ? '' : 's'} detectado${importParse.scripts.length === 1 ? '' : 's'} — confirme os campos e crie.`
    );
  };

  /** Lê o ficheiro escolhido (.csv/.txt/.json) para a zona de importação. */
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImportText(await file.text());
    } catch {
      notify('error', 'Não foi possível ler o ficheiro escolhido.');
    }
  };

  const updateDraft = (index: number, patch: Partial<ScriptDraft>) =>
    setScriptDrafts((list) => list.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));

  const removeDraft = (index: number) => setScriptDrafts((list) => list.filter((_, i) => i !== index));

  const draftsInvalid = scriptDrafts.length === 0 || scriptDrafts.some((draft) => !draft.title.trim() || !draft.message.trim());

  const confirmScriptImport = async () => {
    if (draftsInvalid) {
      notify('error', 'Preencha pelo menos o título e a mensagem de todos os scripts.');
      return;
    }
    await createScripts(
      scriptDrafts.map((draft) => ({
        ...draft,
        argumentsList: draft.argumentsList.split('\n').map((line) => line.trim()).filter(Boolean),
      }))
    );
    closeScriptImport();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Scripts Comerciais"
        subtitle="Biblioteca versionada de abordagens por canal, persona e momento do funil."
        actions={
          can('contacts.create') && (
            <div className="flex flex-wrap items-center gap-2">
              <GhostButton onClick={openScriptImport}>
                <Upload className="h-4 w-4" />
                Importar Scripts
              </GhostButton>
              <PrimaryButton onClick={openNewScript}>
                <Plus className="h-4 w-4" />
                Novo Script
              </PrimaryButton>
            </div>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Pesquisar scripts por título ou conteúdo..." />
        <select
          aria-label="Filtrar categoria de script"
          className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="">Todas as categorias</option>
          {SCRIPT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {scripts.length === 0 ? (
        <EmptyState
          title="Nenhum script disponível"
          description="Crie modelos reutilizáveis para WhatsApp, telefone, email e seguimento de propostas."
          actionLabel="Criar Primeiro Script"
          onAction={openNewScript}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {scripts.map((sc) => {
            const rate = sc.usageCount > 0 ? Math.round((sc.successCount / sc.usageCount) * 100) : 0;
            return (
              <div key={sc.id} className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#5E6C84]">
                      {sc.category} · {sc.channel} · v{sc.version} · {rate}% sucesso ({sc.usageCount} usos)
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-[#172B4D]">{sc.title}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {can('contacts.edit') && (
                      <button
                        type="button"
                        aria-label={`Editar script ${sc.title}`}
                        onClick={() => openEditScript(sc)}
                        className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#F7F8FA] hover:text-[#172B4D]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Copiar ${sc.title}`}
                      onClick={() => {
                        navigator.clipboard?.writeText(sc.message);
                        notify('info', 'Texto do script copiado.');
                      }}
                      className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#F7F8FA]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Arquivar ${sc.title}`}
                      onClick={() => void updateScript(sc.id, { archived: true })}
                      className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#F7F8FA]"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#5E6C84]"><strong>Objectivo:</strong> {sc.objective || '—'}</p>
                <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 text-xs text-[#252A34] whitespace-pre-wrap">
                  {sc.message}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[#5E6C84]">
                    <strong>Próximo passo:</strong> {sc.recommendedNextStep || '—'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void updateScript(sc.id, {
                          usageCount: sc.usageCount + 1,
                          successCount: sc.successCount + 1,
                        })
                      }
                      className="rounded border border-[#E8EBEF] px-2 py-1 text-[11px] font-medium text-[#16A34A] hover:bg-[#F7F8FA]"
                    >
                      Registar Sucesso
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void createScript({
                          ...sc,
                          title: `${sc.title} (v${sc.version + 1})`,
                          version: sc.version + 1,
                        })
                      }
                      className="rounded border border-[#E8EBEF] px-2 py-1 text-[11px] font-medium text-[#172B4D] hover:bg-[#F7F8FA]"
                    >
                      Nova Versão
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={scriptModal}
        onClose={() => setScriptModal(false)}
        title={editingScript ? `Editar Script: ${editingScript.title}` : 'Criar Script Comercial'}
        wide
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const payload = {
              ...scriptForm,
              argumentsList: scriptForm.argumentsList.split('\n').map((s) => s.trim()).filter(Boolean),
            };
            if (editingScript) {
              await updateScript(editingScript.id, payload);
            } else {
              await createScript(payload);
            }
            setScriptModal(false);
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel required>Título do script</FieldLabel>
              <input required className={inputClassName} value={scriptForm.title} onChange={(e) => setScriptForm({ ...scriptForm, title: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Categoria</FieldLabel>
              <select className={inputClassName} value={scriptForm.category} onChange={(e) => setScriptForm({ ...scriptForm, category: e.target.value })}>
                {SCRIPT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel>Canal</FieldLabel>
              <select className={inputClassName} value={scriptForm.channel} onChange={(e) => setScriptForm({ ...scriptForm, channel: e.target.value })}>
                {Array.from(new Set([...workspaceChannels, scriptForm.channel])).map((ch) => (
                  <option key={ch} value={ch}>{ch}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Objectivo</FieldLabel>
              <input className={inputClassName} value={scriptForm.objective} onChange={(e) => setScriptForm({ ...scriptForm, objective: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Mensagem / Guião</FieldLabel>
              <textarea required rows={4} className={inputClassName} value={scriptForm.message} onChange={(e) => setScriptForm({ ...scriptForm, message: e.target.value })} placeholder="Use {{nome}}, {{empresa}}, {{sector}}..." />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Argumentos principais (1 por linha)</FieldLabel>
              <textarea rows={2} className={inputClassName} value={scriptForm.argumentsList} onChange={(e) => setScriptForm({ ...scriptForm, argumentsList: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Próximo passo recomendado</FieldLabel>
              <input className={inputClassName} value={scriptForm.recommendedNextStep} onChange={(e) => setScriptForm({ ...scriptForm, recommendedNextStep: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => setScriptModal(false)}>Cancelar</GhostButton>
            <PrimaryButton type="submit">{editingScript ? 'Guardar Alterações' : 'Guardar Script'}</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Modal de importação: campos necessários a preencher (um ou vários scripts) */}
      <Modal
        open={scriptImportOpen}
        onClose={closeScriptImport}
        title={`Importar Scripts — ${scriptDrafts.length} por preencher`}
        wide
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="max-w-lg text-xs text-[#5E6C84]">
              Preencha os campos necessários de cada script e confirme. Para vários, use{' '}
              <strong>«Adicionar script»</strong>, <strong>copie o modelo</strong> dos campos, ou use a zona abaixo
              para <strong>importar um ficheiro / colar conteúdo</strong> — o sistema deteta se é um só ou vários e
              preenche os campos.
            </p>
            <div className="flex flex-wrap gap-2">
              <GhostButton onClick={() => void copyFieldModel()}>
                <Copy className="h-4 w-4" />
                Copiar modelo
              </GhostButton>
              <GhostButton onClick={addDraft}>
                <Plus className="h-4 w-4" />
                Adicionar script
              </GhostButton>
            </div>
          </div>

          {/* Zona de importar ficheiro ou colar conteúdo (deteta 1 ou vários) */}
          <div className="space-y-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F7F8FA] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#172B4D]">
                Já tem os scripts prontos? Importe um ficheiro ou cole o conteúdo
              </span>
              <label className="cursor-pointer rounded-lg border border-[#E8EBEF] bg-white px-3 py-1.5 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA]">
                Escolher ficheiro (.csv, .txt, .json)
                <input
                  type="file"
                  accept=".csv,.txt,.json,.md,text/plain,application/json"
                  className="hidden"
                  onChange={(e) => void handleImportFile(e)}
                />
              </label>
            </div>
            <textarea
              rows={4}
              className={inputClassName}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={'Título: Boas-vindas ao parceiro\nCategoria: Parceiros\nCanal: WhatsApp\nMensagem:\nOlá {{nome}}, seja bem-vindo!\n\n---\n\nTítulo: Seguimento pós-proposta\nMensagem:\nOlá {{nome}}, viu a proposta?'}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  importParse.error
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                    : importParse.scripts.length > 0
                      ? 'border-[#0F9D58]/40 bg-[#F0FDF4] text-[#0F9D58]'
                      : 'border-[#CBD5E1] bg-white text-[#5E6C84]'
                }`}
              >
                {describeDetection(importParse)}
              </span>
              <PrimaryButton onClick={applyDetectedScripts} disabled={importParse.scripts.length === 0}>
                <Upload className="h-4 w-4" />
                Preencher campos ({importParse.scripts.length})
              </PrimaryButton>
            </div>
          </div>

          <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
            {scriptDrafts.map((draft, index) => (
              <div key={`${draft.title}-${index}`} className="space-y-3 rounded-xl border border-[#E8EBEF] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#172B4D]">Script {index + 1}</span>
                  {scriptDrafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDraft(index)}
                      className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      Remover
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <FieldLabel required>Título</FieldLabel>
                    <input
                      className={inputClassName}
                      value={draft.title}
                      onChange={(e) => updateDraft(index, { title: e.target.value })}
                    />
                  </div>
                  <div>
                    <FieldLabel>Categoria</FieldLabel>
                    <select
                      className={inputClassName}
                      value={draft.category}
                      onChange={(e) => updateDraft(index, { category: e.target.value })}
                    >
                      {Array.from(new Set([...SCRIPT_CATEGORIES, draft.category])).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <FieldLabel>Canal</FieldLabel>
                    <select
                      className={inputClassName}
                      value={draft.channel}
                      onChange={(e) => updateDraft(index, { channel: e.target.value })}
                    >
                      {Array.from(new Set([...workspaceChannels, draft.channel])).map((ch) => (
                        <option key={ch} value={ch}>{ch}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <FieldLabel>Objectivo</FieldLabel>
                    <input
                      className={inputClassName}
                      value={draft.objective}
                      onChange={(e) => updateDraft(index, { objective: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>Contexto de uso</FieldLabel>
                    <input
                      className={inputClassName}
                      value={draft.usageContext}
                      onChange={(e) => updateDraft(index, { usageContext: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel required>Mensagem / Guião</FieldLabel>
                    <textarea
                      rows={4}
                      className={inputClassName}
                      value={draft.message}
                      onChange={(e) => updateDraft(index, { message: e.target.value })}
                      placeholder="Use {{nome}}, {{empresa}}, {{sector}}..."
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>Argumentos principais (1 por linha)</FieldLabel>
                    <textarea
                      rows={2}
                      className={inputClassName}
                      value={draft.argumentsList}
                      onChange={(e) => updateDraft(index, { argumentsList: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel>Próximo passo recomendado</FieldLabel>
                    <input
                      className={inputClassName}
                      value={draft.recommendedNextStep}
                      onChange={(e) => updateDraft(index, { recommendedNextStep: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#5E6C84]">
              {scriptDrafts.length} script{scriptDrafts.length === 1 ? '' : 's'} pronto
              {scriptDrafts.length === 1 ? '' : 's'} para criar
              {draftsInvalid && <strong className="ml-1 text-[#B91C1C]">— falta título ou mensagem</strong>}
            </span>
            <div className="flex gap-2">
              <GhostButton onClick={closeScriptImport}>Cancelar</GhostButton>
              <PrimaryButton onClick={() => void confirmScriptImport()} disabled={draftsInvalid}>
                Criar {scriptDrafts.length} script{scriptDrafts.length === 1 ? '' : 's'}
              </PrimaryButton>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
