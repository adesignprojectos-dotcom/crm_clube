import { ArrowRight, Check, X } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import { GhostButton, Modal, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { getWorkspacePartnerStatuses, getWorkspaceRelationshipTypes } from './engine';
import type { AppModuleId, CRMDataset, IntelligenceRecommendation } from '../../types/crm';

type RecommendationRecord = IntelligenceRecommendation & { isLivePreview?: boolean };

const REC_CONTEXT_LABELS: Record<IntelligenceRecommendation['contextType'], string> = {
  contact: 'Contacto',
  task: 'Tarefa',
};

const REC_CONTEXT_MODULES: Record<IntelligenceRecommendation['contextType'], AppModuleId> = {
  contact: 'contacts',
  task: 'tasks',
};

const PRIORITY_LABELS: Record<IntelligenceRecommendation['priority'], string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

const STATUS_LABELS: Record<IntelligenceRecommendation['status'], string> = {
  pendente: 'Pendente',
  aplicada: 'Aplicada',
  ignorada: 'Ignorada',
};

const OUTCOME_LABELS: Record<NonNullable<IntelligenceRecommendation['outcome']>, string> = {
  positivo: 'Positivo',
  neutro: 'Neutro',
  negativo: 'Negativo',
};

const SUPPORTING_DATA_LABELS: Record<string, string> = {
  daysSinceCreated: 'Dias desde criação',
  daysSinceJoined: 'Dias desde inscrição',
  daysStagnant: 'Dias sem movimento',
  daysPending: 'Dias pendente',
  inactiveDays: 'Dias inactivo',
  sector: 'Sector',
  score: 'Score',
  scoreBand: 'Classificação',
  status: 'Estado',
  followUpDate: 'Data de acompanhamento',
  expectedCloseDate: 'Fecho esperado',
  dueDate: 'Data limite',
  nextAction: 'Próxima acção',
  taskType: 'Tipo de tarefa',
  potentialValue: 'Valor potencial',
  probability: 'Probabilidade',
  contactId: 'Contacto relacionado',
  relationshipId: 'Relação',
  referralId: 'Indicação',
  partnerContactId: 'Parceiro',
  referralsCount: 'Indicações',
};

function supportingLabel(key: string): string {
  return (
    SUPPORTING_DATA_LABELS[key] ??
    key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (char) => char.toUpperCase())
  );
}

function formatSupportingValue(key: string, value: unknown, currency: string): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number') {
    if (/value|amount/i.test(key)) return formatCurrency(value, currency);
    if (/probability/i.test(key)) return `${value}%`;
    return value.toLocaleString('pt-PT');
  }
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'string') {
    if (/date/i.test(key)) return formatDatePT(value);
    return value;
  }
  return JSON.stringify(value);
}

interface RecommendationContactDetails {
  contact: CRMDataset['contacts'][number];
  owner: CRMDataset['members'][number] | null;
}

function getRecommendationContactDetails(
  dataset: CRMDataset,
  recommendation: IntelligenceRecommendation
): RecommendationContactDetails | null {
  let contactId: string | null = null;

  if (recommendation.contextType === 'contact') {
    contactId = recommendation.contextId;
  } else if (recommendation.contextType === 'task') {
    const task = dataset.tasks.find((item) => item.id === recommendation.contextId);
    contactId = task?.contactId ?? null;
  }

  if (!contactId) return null;
  const contact = dataset.contacts.find((item) => item.id === contactId);
  if (!contact) return null;

  const owner = contact.ownerMemberId
    ? dataset.members.find((member) => member.id === contact.ownerMemberId) ?? null
    : null;

  return { contact, owner };
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2">
      <p className="text-[11px] text-[#6B778C]">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-[#172B4D]">{value}</p>
    </div>
  );
}

export function RecommendationDetailModal({
  recommendation,
  onClose,
}: {
  recommendation: RecommendationRecord | null;
  onClose: () => void;
}) {
  const { dataset, can, resolveRecommendation, setSelectedContactId, setActiveModule } = useCRM();
  const currency = dataset?.workspace.currency ?? 'AOA';
  const rec = recommendation;
  const canManage = Boolean(
    rec && !rec.isLivePreview && rec.status === 'pendente' && can('intelligence.manage')
  );
  const contactDetails = dataset && rec ? getRecommendationContactDetails(dataset, rec) : null;
  const contactRelationships =
    dataset && contactDetails
      ? dataset.contactRelationships.filter((relationship) => relationship.contactId === contactDetails.contact.id)
      : [];
  const relationshipTypeLabels = dataset
    ? Object.fromEntries(getWorkspaceRelationshipTypes(dataset.workspace).map((item) => [item.key, item.label]))
    : {};
  const partnerStatusLabels = dataset
    ? Object.fromEntries(getWorkspacePartnerStatuses(dataset.workspace).map((item) => [item.key, item.label]))
    : {};

  const openRecord = () => {
    if (!rec) return;
    if (rec.contextType === 'contact') setSelectedContactId(rec.contextId);
    setActiveModule(REC_CONTEXT_MODULES[rec.contextType]);
    onClose();
  };

  const openContact = () => {
    if (!contactDetails) return;
    setSelectedContactId(contactDetails.contact.id);
    setActiveModule('contacts');
    onClose();
  };

  const resolve = (
    status: 'aplicada' | 'ignorada',
    outcome: 'positivo' | 'neutro' | 'negativo' | null = null,
    outcomeNotes = ''
  ) => {
    if (!rec) return;
    void resolveRecommendation(rec.id, status, outcome, outcomeNotes);
    onClose();
  };

  return (
    <Modal
      open={rec !== null}
      onClose={onClose}
      title={rec?.title ?? 'Recomendação'}
      subtitle={
        rec
          ? `${REC_CONTEXT_LABELS[rec.contextType]} · Prioridade ${PRIORITY_LABELS[rec.priority]} · ${formatDatePT(rec.createdAt)}`
          : undefined
      }
      wide
    >
      {rec && (
        <div className="space-y-5">
          {rec.isLivePreview && (
            <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
              Recomendação preliminar gerada em tempo real. Execute "Analisar Mercado" para a persistir no motor de inteligência.
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <DetailItem label="Contexto" value={REC_CONTEXT_LABELS[rec.contextType]} />
            <DetailItem label="Prioridade" value={PRIORITY_LABELS[rec.priority]} />
            <DetailItem label="Estado" value={STATUS_LABELS[rec.status]} />
            {rec.outcome && <DetailItem label="Resultado" value={OUTCOME_LABELS[rec.outcome]} />}
            {rec.resolvedAt && <DetailItem label="Resolvida em" value={formatDatePT(rec.resolvedAt)} />}
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#5E6C84]">Motivo</p>
            <p className="mt-1 text-sm leading-relaxed text-[#252A34]">{rec.reason}</p>
          </div>

          <div className="rounded-xl border border-[#F96326]/30 bg-[#FFF8F5] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[#E05218]">Acção sugerida</p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-[#172B4D]">{rec.suggestedAction}</p>
          </div>

          {contactDetails && (
            <div className="rounded-xl border border-[#E8EBEF] bg-white p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-[#5E6C84]">Contacto associado</p>
                  <h3 className="mt-1 text-base font-bold text-[#172B4D]">{contactDetails.contact.fullName}</h3>
                  <p className="mt-0.5 text-xs text-[#5E6C84]">
                    {[
                      contactDetails.contact.profession,
                      contactDetails.contact.jobTitle,
                      contactDetails.contact.sector,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Sem informação profissional'}
                  </p>
                </div>
                <GhostButton onClick={openContact}>
                  Abrir contacto
                  <ArrowRight className="h-3.5 w-3.5" />
                </GhostButton>
              </div>

              {contactRelationships.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {contactRelationships.map((relationship) => {
                    const typeLabel = relationshipTypeLabels[relationship.relationshipType] ?? relationship.relationshipType;
                    const statusLabel = partnerStatusLabels[relationship.status] ?? relationship.status;
                    return (
                      <span
                        key={relationship.id}
                        className="rounded-full border border-[#E8EBEF] bg-[#F7F8FA] px-2.5 py-1 text-[11px] font-semibold text-[#172B4D]"
                      >
                        {typeLabel}
                        {statusLabel ? ` · ${statusLabel}` : ''}
                      </span>
                    );
                  })}
                </div>
              )}

              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <DetailItem label="Profissão" value={contactDetails.contact.profession || '—'} />
                <DetailItem label="Telefone" value={contactDetails.contact.phone || '—'} />
                <DetailItem label="WhatsApp" value={contactDetails.contact.whatsapp || '—'} />
                <DetailItem label="Email" value={contactDetails.contact.email || '—'} />
                <DetailItem
                  label="Localização"
                  value={
                    [
                      contactDetails.contact.municipality,
                      contactDetails.contact.province,
                      contactDetails.contact.country,
                    ]
                      .filter(Boolean)
                      .join(', ') || '—'
                  }
                />
                <DetailItem label="Origem" value={contactDetails.contact.source || '—'} />
                <DetailItem label="Próxima acção" value={contactDetails.contact.nextAction || '—'} />
                <DetailItem label="Responsável" value={contactDetails.owner?.fullName || '—'} />
                <DetailItem
                  label="Última interacção"
                  value={formatDatePT(contactDetails.contact.lastInteractionAt)}
                />
              </dl>

              {(contactDetails.contact.interests.length > 0 || contactDetails.contact.tags.length > 0) && (
                <div className="flex flex-wrap gap-1.5 border-t border-[#E8EBEF] pt-3">
                  {[...contactDetails.contact.interests, ...contactDetails.contact.tags].slice(0, 8).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#FFF1E8] px-2.5 py-1 text-[11px] font-medium text-[#C2410C]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {contactDetails.contact.notes && (
                <p className="border-t border-[#E8EBEF] pt-3 text-xs leading-relaxed text-[#5E6C84]">
                  <span className="font-semibold text-[#172B4D]">Observações:</span> {contactDetails.contact.notes}
                </p>
              )}
            </div>
          )}

          {rec.outcomeNotes && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#5E6C84]">Notas do resultado</p>
              <p className="mt-1 text-sm leading-relaxed text-[#252A34]">{rec.outcomeNotes}</p>
            </div>
          )}

          {Object.keys(rec.supportingData ?? {}).length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#5E6C84]">Dados de suporte</p>
              <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(rec.supportingData).map(([key, value]) => (
                  <div key={key} className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2">
                    <dt className="text-[11px] text-[#6B778C]">{supportingLabel(key)}</dt>
                    <dd className="mt-0.5 break-words text-sm font-semibold text-[#172B4D]">
                      {formatSupportingValue(key, value, currency)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E8EBEF] pt-4">
            {(rec.contextType !== 'contact' || !contactDetails) && (
              <GhostButton onClick={openRecord}>
                Abrir registo
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
            )}
            {canManage && (
              <>
                <GhostButton onClick={() => resolve('ignorada')} className="text-[#5E6C84] hover:text-[#DC2626]">
                  <X className="h-3.5 w-3.5" />
                  Ignorar
                </GhostButton>
                <SecondaryButton onClick={() => resolve('aplicada', 'neutro', 'Executada sem resposta ainda')}>
                  Aplicada (Neutro)
                </SecondaryButton>
                <PrimaryButton onClick={() => resolve('aplicada', 'positivo', 'Aplicada com sucesso')}>
                  <Check className="h-3.5 w-3.5" />
                  Aplicada (Positivo)
                </PrimaryButton>
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
