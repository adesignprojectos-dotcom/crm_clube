import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit3,
  MessageSquarePlus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import {
  computeGoalProgress,
  computePartnerPerformance,
  findDuplicateContact,
  getWorkspacePartnerStatuses,
  getWorkspaceRelationshipTypes,
  GOAL_METRIC_LABELS,
} from '../intelligence/engine';
import { exportRowsToExcel, formatCurrency, formatDatePT, normalizeImportedRelationshipType, todayISO, type ImportedContact } from '../../lib/formatters';
import { DEFAULT_IMPORT_LIMIT, previewImportRows, toImportTarget, type ImportRow } from '../../lib/contactImport';
import { CONTACT_IMPORT_ACCEPT, contactsToCSV, extractContactRowsFromFile, parseContactsText } from '../../lib/contactDocumentImport';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  EmptyState,
  FieldLabel,
  GhostButton,
  Modal,
  PageHeader,
  PaginationControls,
  PrimaryButton,
  SaveFeedbackModal,
  SearchInput,
  SecondaryButton,
  inputClassName,
  type SaveFeedbackStatus,
} from '../../components/ui/Primitives';
import type { Contact, ContactRelationship, Task } from '../../types/crm';

type ContactTab = 'overview' | 'professional' | 'history' | 'tasks' | 'profile' | 'recommendations';

const REFERRAL_STAGE_LABELS: Record<string, string> = {
  indicado: 'Cliente indicado',
  oportunidade: 'Oportunidade criada',
  em_negociacao: 'Venda em negociação',
  concretizada: 'Venda concretizada',
  perdida: 'Venda perdida',
};

const TASK_TYPE_LABELS: Record<Task['taskType'], string> = {
  chamada: 'Chamada',
  reuniao: 'Reunião',
  seguimento: 'Seguimento',
  envio_proposta: 'Proposta',
  contacto: 'Contacto',
  recrutamento_parceiro: 'Recrutamento',
  acompanhamento_parceiro: 'Acomp. parceiro',
  formacao: 'Formação',
  indicacao: 'Indicação',
  outra: 'Outra',
};

const TASK_PRIORITY_LABELS: Record<Task['priority'], string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
  urgente: 'Urgente',
};

type ImportTaskScope = 'novos' | 'todos';

type ContactForm = {
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  province: string;
  municipality: string;
  country: string;
  profession: string;
  jobTitle: string;
  sector: string;
  source: string;
  ownerMemberId: string;
  nextAction: string;
  initialRelationshipType: string;
  interests: string;
  tags: string;
  notes: string;
};

interface ContactFormModalProps {
  open: boolean;
  editing: Contact | null;
  form: ContactForm;
  onFormChange: (patch: Partial<ContactForm>) => void;
  onClose: () => void;
  onSave: (e: React.FormEvent) => void;
  duplicateMatch: Contact | null;
  members: Array<{ id: string; fullName: string }>;
  relationshipTypes: Array<{ key: string; label: string }>;
}

function ContactFormModal({
  open,
  editing,
  form,
  onFormChange,
  onClose,
  onSave,
  duplicateMatch,
  members,
  relationshipTypes,
}: ContactFormModalProps) {
  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Editar Contacto' : 'Novo Contacto'} wide>
      <form onSubmit={onSave} className="space-y-4">
        {duplicateMatch && (
          <div className="rounded-lg border border-[#F59E0B] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
            <p className="font-semibold">Possível contacto duplicado detectado</p>
            <p className="mt-0.5">
              Já existe <strong>{duplicateMatch.fullName}</strong> ({duplicateMatch.email || duplicateMatch.whatsapp || duplicateMatch.phone}). Utilize a ficha existente e associe um novo relacionamento em vez de duplicar o registo.
            </p>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="contact-name" required>Nome completo</FieldLabel>
            <input id="contact-name" required className={inputClassName} value={form.fullName} onChange={(e) => onFormChange({ fullName: e.target.value })} />
          </div>
          <div><FieldLabel htmlFor="contact-phone">Telefone</FieldLabel><input id="contact-phone" className={inputClassName} value={form.phone} onChange={(e) => onFormChange({ phone: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-wa">WhatsApp</FieldLabel><input id="contact-wa" className={inputClassName} value={form.whatsapp} onChange={(e) => onFormChange({ whatsapp: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-email">Email</FieldLabel><input id="contact-email" type="email" className={inputClassName} value={form.email} onChange={(e) => onFormChange({ email: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-job">Cargo</FieldLabel><input id="contact-job" className={inputClassName} value={form.jobTitle} onChange={(e) => onFormChange({ jobTitle: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-prof">Profissão</FieldLabel><input id="contact-prof" className={inputClassName} value={form.profession} onChange={(e) => onFormChange({ profession: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-sector">Sector de actividade</FieldLabel><input id="contact-sector" className={inputClassName} value={form.sector} onChange={(e) => onFormChange({ sector: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-province">Província</FieldLabel><input id="contact-province" className={inputClassName} value={form.province} onChange={(e) => onFormChange({ province: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-muni">Município</FieldLabel><input id="contact-muni" className={inputClassName} value={form.municipality} onChange={(e) => onFormChange({ municipality: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-address">Endereço</FieldLabel><input id="contact-address" className={inputClassName} value={form.address} onChange={(e) => onFormChange({ address: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-country">País</FieldLabel><input id="contact-country" className={inputClassName} value={form.country} onChange={(e) => onFormChange({ country: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-source">Origem do contacto</FieldLabel><input id="contact-source" className={inputClassName} value={form.source} onChange={(e) => onFormChange({ source: e.target.value })} /></div>
          <div>
            <FieldLabel htmlFor="contact-owner">Responsável pelo acompanhamento</FieldLabel>
            <select id="contact-owner" className={inputClassName} value={form.ownerMemberId} onChange={(e) => onFormChange({ ownerMemberId: e.target.value })}>
              <option value="">Sem responsável</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
            </select>
          </div>
            <div>
              <FieldLabel htmlFor="contact-rel-init" required>Categoria do contacto</FieldLabel>
              <select id="contact-rel-init" required className={inputClassName} value={form.initialRelationshipType} onChange={(e) => onFormChange({ initialRelationshipType: e.target.value })}>
                {relationshipTypes.map((rt) => <option key={rt.key} value={rt.key}>{rt.label}</option>)}
              </select>
              <p className="mt-1 text-[11px] leading-snug text-[#8993A4]">Cliente, Parceiro ou outra categoria comercial deste contacto.</p>
            </div>
          <div className="sm:col-span-2"><FieldLabel htmlFor="contact-next">Próxima acção</FieldLabel><input id="contact-next" className={inputClassName} value={form.nextAction} onChange={(e) => onFormChange({ nextAction: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-interests">Interesses (separados por vírgula)</FieldLabel><input id="contact-interests" className={inputClassName} value={form.interests} onChange={(e) => onFormChange({ interests: e.target.value })} /></div>
          <div><FieldLabel htmlFor="contact-tags">Etiquetas (separadas por vírgula)</FieldLabel><input id="contact-tags" className={inputClassName} value={form.tags} onChange={(e) => onFormChange({ tags: e.target.value })} /></div>
          <div className="sm:col-span-2"><FieldLabel htmlFor="contact-notes">Observações</FieldLabel><textarea id="contact-notes" rows={2} className={inputClassName} value={form.notes} onChange={(e) => onFormChange({ notes: e.target.value })} /></div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <PrimaryButton type="submit">{editing ? 'Guardar Alterações' : 'Criar Contacto'}</PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}

export type ContactSaveStatus = SaveFeedbackStatus;

export function ContactSaveFeedbackModal({
  status,
  error,
  onClose,
}: {
  status: ContactSaveStatus | null;
  error: string;
  onClose: () => void;
}) {
  return <SaveFeedbackModal status={status} error={error} onClose={onClose} subject="contacto" />;
}

export function ContactsPage() {
  const {
    dataset,
    can,
    selectedContactId,
    setSelectedContactId,
    createContact,
    updateContact,
    deleteContact,
    importContacts,
    createRelationship,
    updateRelationship,
    deleteRelationship,
    activatePartner,
    logCommunication,
    createTask,
    createTasks,
    notify,
  } = useCRM();

  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const [relationshipFilter, setRelationshipFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'sector'>('recent');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<ContactSaveStatus | null>(null);
  const [saveFeedbackError, setSaveFeedbackError] = useState('');
  const savingContactRef = useRef(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvInput, setCsvInput] = useState('');
  // Contactos já extraídos de um ficheiro Word/PDF (a caixa de texto mostra o CSV equivalente, editável).
  const [fileImportRows, setFileImportRows] = useState<ImportedContact[] | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importFileError, setImportFileError] = useState('');
  const [importingFile, setImportingFile] = useState(false);
  // Por omissão a importação inscreve parceiros (conta para a meta de inscrições);
  // quem importar outra lista pode trocar para "Sem relacionamento" no modal.
  const [importRelationshipType, setImportRelationshipType] = useState('parceiro');
  // Tarefa a fazer para os contactos da importação (opcional).
  const [importTaskEnabled, setImportTaskEnabled] = useState(false);
  const [importTaskScope, setImportTaskScope] = useState<ImportTaskScope>('novos');
  const [importTaskType, setImportTaskType] = useState<Task['taskType']>('contacto');
  const [importTaskTitle, setImportTaskTitle] = useState('Contactar {nome}');
  const [importTaskDescription, setImportTaskDescription] = useState('');
  const [importTaskDueDate, setImportTaskDueDate] = useState(todayISO());
  const [importTaskDueTime, setImportTaskDueTime] = useState('09:00');
  const [importTaskPriority, setImportTaskPriority] = useState<Task['priority']>('media');

  const [activeTab, setActiveTab] = useState<ContactTab>('overview');
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [relModalOpen, setRelModalOpen] = useState(false);
  const [editingRel, setEditingRel] = useState<ContactRelationship | null>(null);

  const [form, setForm] = useState<ContactForm>({
    fullName: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    province: 'Luanda',
    municipality: '',
    country: 'Angola',
    profession: '',
    jobTitle: '',
    sector: '',
    source: 'Prospecção Activa',
    ownerMemberId: '',
    nextAction: '',
    initialRelationshipType: 'potencial_cliente',
    interests: '',
    tags: '',
    notes: '',
  });

  const [relForm, setRelForm] = useState({
    relationshipType: 'parceiro',
    status: 'activo',
    source: '',
    ownerMemberId: '',
    nextAction: '',
    notes: '',
    joinedAt: todayISO(),
    trainingCompleted: false,
    trainingNotes: '',
  });

  const [logForm, setLogForm] = useState({
    channel: 'WhatsApp',
    direction: 'saida' as 'saida' | 'entrada',
    relationshipId: '',
    subject: '',
    summary: '',
    outcome: 'positivo' as 'positivo' | 'neutro' | 'sem_resposta' | 'negativo',
  });

  const contacts = dataset?.contacts ?? [];
  const relationships = dataset?.contactRelationships ?? [];
  const members = dataset?.members ?? [];

  const relationshipTypes = useMemo(
    () => getWorkspaceRelationshipTypes(dataset?.workspace),
    [dataset?.workspace]
  );
  const partnerStatuses = useMemo(
    () => getWorkspacePartnerStatuses(dataset?.workspace),
    [dataset?.workspace]
  );
  const relTypeLabelMap = useMemo(
    () => Object.fromEntries(relationshipTypes.map((r) => [r.key, r.label])),
    [relationshipTypes]
  );
  const partnerStatusLabelMap = useMemo(
    () => Object.fromEntries(partnerStatuses.map((s) => [s.key, s.label])),
    [partnerStatuses]
  );

  const sectors = useMemo(() => {
    const s = new Set<string>();
    for (const c of contacts) if (c.sector) s.add(c.sector);
    return Array.from(s).sort();
  }, [contacts]);

  // Linhas da importação: as extraídas de Word/PDF, ou o texto colado/carregado (CSV, Markdown…).
  const parsedImportRows = useMemo(
    () => fileImportRows ?? parseContactsText(csvInput),
    [fileImportRows, csvInput]
  );

  // Pré-análise da lista antes de importar: novos × já cadastrados × repetidos × fora do limite.
  const importPreview = useMemo(() => {
    const rows = parsedImportRows;
    if (rows.length === 0) return null;
    const configuredLimit = Number(dataset?.workspace.strategyConfig.contactsImportLimit);
    const limit = Number.isFinite(configuredLimit) && configuredLimit > 0 ? Math.floor(configuredLimit) : DEFAULT_IMPORT_LIMIT;
    const preview = previewImportRows(rows, contacts, limit);
    const relTypeFor = (row: ImportRow) => normalizeImportedRelationshipType(row.relationshipType) || importRelationshipType || '';
    const existingRelKeys = new Set(relationships.map((r) => `${r.contactId}:${r.relationshipType}`));
    const pendingRelationships = preview.registered.reduce(
      (total, { row, contact }) => {
        const relType = relTypeFor(row);
        return total + (relType && !existingRelKeys.has(`${contact.id}:${relType}`) ? 1 : 0);
      },
      0
    );
    const canImport = preview.fresh.length > 0 || pendingRelationships > 0;
    const taskTargets =
      importTaskScope === 'todos' ? preview.fresh.length + preview.registered.length : preview.fresh.length;
    return { ...preview, pendingRelationships, canImport, taskTargets };
  }, [parsedImportRows, contacts, relationships, dataset, importRelationshipType, importTaskScope]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts
      .filter((c) => (showArchived ? c.archived : !c.archived))
      .filter((c) => (!sectorFilter ? true : c.sector === sectorFilter))
      .filter((c) => {
        if (!relationshipFilter) return true;
        return relationships.some((r) => r.contactId === c.id && r.relationshipType === relationshipFilter);
      })
      .filter((c) => {
        if (!q) return true;
        const cRels = relationships
          .filter((r) => r.contactId === c.id)
          .map((r) => relTypeLabelMap[r.relationshipType] || r.relationshipType)
          .join(' ');
        return `${c.fullName} ${c.email} ${c.phone} ${c.whatsapp} ${c.jobTitle} ${c.sector} ${c.tags.join(' ')} ${cRels}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.fullName.localeCompare(b.fullName);
        if (sortBy === 'sector') return a.sector.localeCompare(b.sector);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [contacts, showArchived, sectorFilter, relationshipFilter, relationships, relTypeLabelMap, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const selectedContact = contacts.find((c) => c.id === selectedContactId) ?? null;

  const duplicateMatch = useMemo(
    () => (editing ? null : findDuplicateContact(form, contacts)),
    [editing, form, contacts]
  );

  const openCreateModal = () => {
    setSaveFeedback(null);
    setSaveFeedbackError('');
    setEditing(null);
    setForm({
      fullName: '',
      phone: '',
      whatsapp: '',
      email: '',
      address: '',
      province: 'Luanda',
      municipality: '',
      country: 'Angola',
      profession: '',
      jobTitle: '',
      sector: '',
      source: 'Prospecção Activa',
      ownerMemberId: dataset?.currentMember.id || '',
      nextAction: '',
      initialRelationshipType: 'potencial_cliente',
      interests: '',
      tags: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (c: Contact) => {
    setSaveFeedback(null);
    setSaveFeedbackError('');
    setEditing(c);
    setForm({
      fullName: c.fullName,
      phone: c.phone,
      whatsapp: c.whatsapp,
      email: c.email,
      address: c.address,
      province: c.province,
      municipality: c.municipality,
      country: c.country,
      profession: c.profession,
      jobTitle: c.jobTitle,
      sector: c.sector,
      source: c.source,
      ownerMemberId: c.ownerMemberId || '',
      nextAction: c.nextAction || '',
      initialRelationshipType: relationships.find((relationship) => relationship.contactId === c.id)?.relationshipType || 'potencial_cliente',
      interests: c.interests.join(', '),
      tags: c.tags.join(', '),
      notes: c.notes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingContactRef.current) return;
    if (!editing && duplicateMatch) {
      setSaveFeedbackError(`Já existe um contacto com estes dados: ${duplicateMatch.fullName}. Abra a ficha existente para actualizar ou associar outro relacionamento.`);
      setSaveFeedback('error');
      return;
    }
    savingContactRef.current = true;
    setSaveFeedbackError('');
    setSaveFeedback('saving');
    const payload = {
      ...form,
      ownerMemberId: form.ownerMemberId || null,
      interests: form.interests.split(',').map((x) => x.trim()).filter(Boolean),
      tags: form.tags.split(',').map((x) => x.trim()).filter(Boolean),
    };
    try {
      if (editing) {
        await updateContact(editing.id, payload);
        const currentRelationship = relationships.find((relationship) => relationship.contactId === editing.id);
        if (currentRelationship && currentRelationship.relationshipType !== form.initialRelationshipType) {
          const status = form.initialRelationshipType === 'parceiro'
            ? (currentRelationship.relationshipType === 'parceiro' ? currentRelationship.status : 'registado')
            : form.initialRelationshipType === 'potencial_parceiro'
              ? (currentRelationship.relationshipType === 'potencial_parceiro' ? currentRelationship.status : 'em_formacao')
              : 'activo';
          await updateRelationship(currentRelationship.id, {
            relationshipType: form.initialRelationshipType as ContactRelationship['relationshipType'],
            status,
          });
        } else if (!currentRelationship && form.initialRelationshipType) {
          await createRelationship({
            contactId: editing.id,
            relationshipType: form.initialRelationshipType as ContactRelationship['relationshipType'],
            status: form.initialRelationshipType === 'parceiro'
              ? 'registado'
              : form.initialRelationshipType === 'potencial_parceiro'
                ? 'em_formacao'
                : 'activo',
            source: form.source,
            ownerMemberId: form.ownerMemberId || null,
            nextAction: form.nextAction,
            notes: form.notes,
          });
        }
      } else {
        const created = await createContact({ ...payload, relationshipType: form.initialRelationshipType });
        if (!created) {
          setSaveFeedback(null);
          return;
        }
      }
      setSaveFeedback('saved');
    } catch (error) {
      setSaveFeedbackError(error instanceof Error ? error.message : 'Verifique a ligação e tente novamente.');
      setSaveFeedback('error');
    } finally {
      savingContactRef.current = false;
    }
  };

  const closeSaveFeedback = () => {
    const completed = saveFeedback === 'saved';
    setSaveFeedback(null);
    setSaveFeedbackError('');
    if (completed) {
      setModalOpen(false);
      setEditing(null);
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      'sci-contactos.xlsx',
      'Contactos',
      filtered.map((c) => ({
        Nome: c.fullName,
        Relacionamentos: relationships
          .filter((r) => r.contactId === c.id)
          .map((r) => relTypeLabelMap[r.relationshipType] || r.relationshipType)
          .join(' + '),
        Email: c.email,
        Telefone: c.phone,
        WhatsApp: c.whatsapp,
        Cargo: c.jobTitle,
        Sector: c.sector,
        Provincia: c.province,
        Origem: c.source,
        Etiquetas: c.tags.join(', '),
        CriadoEm: formatDatePT(c.createdAt),
      }))
    );
    notify('success', 'Ficheiro Excel de contactos exportado.');
  };

  const resetImportForm = () => {
    setCsvInput('');
    setFileImportRows(null);
    setImportFileName('');
    setImportFileError('');
    setImportRelationshipType('parceiro');
    setImportTaskEnabled(false);
    setImportTaskScope('novos');
    setImportTaskType('contacto');
    setImportTaskTitle('Contactar {nome}');
    setImportTaskDescription('');
    setImportTaskDueDate(todayISO());
    setImportTaskDueTime('09:00');
    setImportTaskPriority('media');
  };

  const handleImportFile = async (file: File) => {
    setImportFileError('');
    setImportingFile(true);
    try {
      const result = await extractContactRowsFromFile(file, { pdfWorkerSrc: pdfWorkerUrl });
      if (result.rows.length === 0) {
        setFileImportRows(null);
        setImportFileName(file.name);
        setImportFileError(
          result.format === 'pdf'
            ? 'Não foi possível identificar contactos neste PDF. Se for um PDF digitalizado (imagem), converta-o em texto ou importe como Word/CSV.'
            : 'Não foi possível identificar contactos neste ficheiro. Use uma tabela com cabeçalho (Nome, Email, Telefone…), blocos "Nome:/Email:/Telefone:" ou linhas com nome e email/telefone.'
        );
        return;
      }
      if (result.format === 'csv' || result.format === 'txt' || result.format === 'md') {
        // Formatos de texto: mantém o conteúdo original editável na caixa de texto.
        setCsvInput(result.text);
        setFileImportRows(null);
      } else {
        // Word/PDF: guarda as linhas extraídas e mostra o CSV equivalente (editável).
        setFileImportRows(result.rows);
        setCsvInput(contactsToCSV(result.rows));
      }
      setImportFileName(`${file.name} — ${result.label}: ${result.rows.length} contacto${result.rows.length === 1 ? '' : 's'} identificado${result.rows.length === 1 ? '' : 's'}`);
    } catch (error) {
      setFileImportRows(null);
      setImportFileName(file.name);
      setImportFileError(error instanceof Error ? error.message : 'Não foi possível ler o ficheiro escolhido.');
    } finally {
      setImportingFile(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parsedImportRows;
    if (parsed.length === 0) {
      notify('error', 'Formato inválido. Carregue um ficheiro CSV, Markdown (.md), Word (.docx) ou PDF, ou cole a lista com Nome, Email, Telefone, Cargo, Sector.');
      return;
    }
    if (importPreview && !importPreview.canImport) {
      notify('error', 'Todos os contactos desta lista já existem na base. Nada a importar.');
      return;
    }
    const items = parsed.map((item) => ({
      ...item,
      relationshipType: item.relationshipType || importRelationshipType || undefined,
    }));
    try {
      const result = await importContacts(items);
      if (result.count === 0 && result.relationshipsCreated === 0) {
        notify('error', 'Todos os contactos desta lista já existem na base. Nada foi importado.');
        return;
      }
      const createFollowUpTasks = importTaskEnabled && importTaskTitle.trim().length > 0;
      if (createFollowUpTasks) {
        const targets = importTaskScope === 'todos'
          ? [...result.created.map(toImportTarget), ...result.registeredContacts]
          : result.created.map(toImportTarget);
        if (targets.length > 0) {
          await createTasks(
            targets.map((target) => ({
              title: importTaskTitle.replace(/{nome}/gi, target.fullName).trim() || `Contactar ${target.fullName}`,
              description: importTaskDescription,
              taskType: importTaskType,
              dueDate: importTaskDueDate || todayISO(),
              dueTime: importTaskDueTime || '09:00',
              priority: importTaskPriority,
              contactId: target.id,
            }))
          );
        }
      }
      resetImportForm();
      setImportOpen(false);
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Não foi possível importar a lista.');
    }
  };

  if (!dataset) return null;

  // Página de detalhes do contacto (Identidade única + múltiplos relacionamentos & processos)
  if (selectedContact) {
    const contactRels = relationships.filter((r) => r.contactId === selectedContact.id);
    const partnerRel = contactRels.find((r) => r.relationshipType === 'parceiro');
    const candidatePartnerRel = contactRels.find((r) => r.relationshipType === 'potencial_parceiro');
    const partnerPerfList = computePartnerPerformance({
      contacts: dataset.contacts,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      sales: dataset.sales,
      logs: dataset.communicationLogs,
    });
    const partnerPerf = partnerPerfList.find((p) => p.contact.id === selectedContact.id) ?? null;

    const referralsMadeByPartner = dataset.referrals.filter((r) => r.partnerContactId === selectedContact.id);
    const referralsAsClient = dataset.referrals.filter((r) => r.clientContactId === selectedContact.id);
    const partnerGoals = dataset.goals.filter((g) => g.partnerContactId === selectedContact.id);

    const contactTasks = dataset.tasks.filter((t) => t.contactId === selectedContact.id);
    const contactLogs = dataset.communicationLogs.filter((l) => l.contactId === selectedContact.id);
    const contactRecs = dataset.recommendations.filter(
      (r) => r.contextType === 'contact' && r.contextId === selectedContact.id
    );
    const contactOwner = members.find((m) => m.id === selectedContact.ownerMemberId);

    const openNewRelModal = () => {
      setEditingRel(null);
      setRelForm({
        relationshipType: 'parceiro',
        status: 'registado',
        source: selectedContact.source || 'Prospecção Activa',
        ownerMemberId: selectedContact.ownerMemberId || dataset.currentMember.id,
        nextAction: '',
        notes: '',
        joinedAt: todayISO(),
        trainingCompleted: false,
        trainingNotes: '',
      });
      setRelModalOpen(true);
    };

    const openEditRelModal = (rel: ContactRelationship) => {
      setEditingRel(rel);
      setRelForm({
        relationshipType: rel.relationshipType,
        status: rel.status,
        source: rel.source,
        ownerMemberId: rel.ownerMemberId || '',
        nextAction: rel.nextAction,
        notes: rel.notes,
        joinedAt: rel.joinedAt || todayISO(),
        trainingCompleted: rel.trainingCompleted,
        trainingNotes: rel.trainingNotes || '',
      });
      setRelModalOpen(true);
    };

    const tabs: Array<{ id: ContactTab; label: string }> = [
      { id: 'overview', label: '1. Visão geral & Relacionamentos' },
      { id: 'professional', label: '2. Informações profissionais' },
      { id: 'history', label: '3. Histórico' },
      { id: 'tasks', label: '4. Tarefas' },
      { id: 'profile', label: '5. Perfil Comercial & Parceiro' },
      { id: 'recommendations', label: '6. Recomendações' },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8EBEF] pb-4">
          <div className="flex items-center gap-3">
            <GhostButton onClick={() => setSelectedContactId(null)}>
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </GhostButton>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-[#172B4D]">{selectedContact.fullName}</h1>
                {contactRels.map((rel) => (
                  <span
                    key={rel.id}
                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                      rel.relationshipType === 'parceiro'
                        ? 'border-[#F96326]/40 bg-[#FFF5F0] text-[#C2410C]'
                        : rel.relationshipType === 'cliente'
                          ? 'border-[#0F9D58]/40 bg-[#F0FDF4] text-[#0F9D58]'
                          : 'border-[#CBD5E1] bg-[#F7F8FA] text-[#172B4D]'
                    }`}
                  >
                    {relTypeLabelMap[rel.relationshipType] || rel.relationshipType} ·{' '}
                    {partnerStatusLabelMap[rel.status] || rel.status}
                  </span>
                ))}
              </div>
              <p className="text-xs text-[#5E6C84] mt-0.5">
                {selectedContact.jobTitle || 'Sem cargo'} · {selectedContact.sector || 'Sector não definido'} ·{' '}
                {selectedContact.province}, {selectedContact.country}
                {contactOwner ? ` · Responsável: ${contactOwner.fullName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {can('contacts.edit') && (
              <GhostButton onClick={() => openEditModal(selectedContact)}>
                <Edit3 className="h-4 w-4" />
                Editar
              </GhostButton>
            )}
            {can('partners.manage') && (candidatePartnerRel || (partnerRel && partnerRel.status !== 'activo')) && (
              <SecondaryButton
                onClick={() =>
                  void activatePartner(selectedContact.id, {
                    relationshipId: partnerRel?.id || candidatePartnerRel?.id,
                  })
                }
              >
                <CheckCircle2 className="h-4 w-4 text-[#0F9D58]" />
                Activar Parceiro
              </SecondaryButton>
            )}
            {can('contacts.delete') && (
              confirmDeleteId === selectedContact.id ? (
                <div className="flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-xs">
                  <span className="font-medium text-[#B91C1C]">Eliminar contacto?</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteContact(selectedContact.id);
                      setConfirmDeleteId(null);
                    }}
                    className="rounded bg-[#DC2626] px-2 py-0.5 font-semibold text-white hover:bg-[#B91C1C]"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded px-1.5 py-0.5 font-medium text-[#5E6C84] hover:bg-white"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <GhostButton onClick={() => setConfirmDeleteId(selectedContact.id)}>
                  <Trash2 className="h-4 w-4 text-[#DC2626]" />
                  Eliminar
                </GhostButton>
              )
            )}
            <GhostButton onClick={() => setLogModalOpen(true)}>
              <MessageSquarePlus className="h-4 w-4" />
              Registar interacção
            </GhostButton>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-[#E8EBEF] pb-2" role="tablist" aria-label="Separadores do contacto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-[#172B4D] text-white'
                  : 'text-[#5E6C84] hover:bg-[#F7F8FA] hover:text-[#172B4D]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#172B4D]">Contactos Directos e Localização</h2>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-[#6B778C]">Telefone</dt>
                    <dd className="font-medium tabular-nums">{selectedContact.phone || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B778C]">WhatsApp</dt>
                    <dd className="font-medium tabular-nums">{selectedContact.whatsapp || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B778C]">Email</dt>
                    <dd className="font-medium">{selectedContact.email || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B778C]">Origem</dt>
                    <dd className="font-medium">{selectedContact.source || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-[#6B778C]">Próxima Acção</dt>
                    <dd className="font-medium text-[#F96326]">{selectedContact.nextAction || 'Nenhuma acção definida'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-[#6B778C]">Endereço</dt>
                    <dd className="font-medium">
                      {[selectedContact.address, selectedContact.municipality, selectedContact.province, selectedContact.country]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#172B4D]">Interesses, Etiquetas e Observações</h2>
                <div>
                  <p className="text-xs text-[#6B778C]">Interesses</p>
                  <p className="mt-1 text-sm text-[#252A34]">
                    {selectedContact.interests.length > 0 ? selectedContact.interests.join(' · ') : 'Nenhum registado'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6B778C]">Etiquetas</p>
                  <p className="mt-1 text-sm text-[#252A34]">
                    {selectedContact.tags.length > 0 ? selectedContact.tags.join(' · ') : 'Sem etiquetas'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6B778C]">Observações</p>
                  <p className="mt-1 text-sm text-[#252A34]">{selectedContact.notes || 'Sem observações.'}</p>
                </div>
              </div>
            </div>

            {/* Bloco Unificado de Relacionamentos Simultâneos */}
            <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#172B4D]">Relacionamentos Comerciais (Identidade Única)</h2>
                  <p className="text-xs text-[#5E6C84]">
                    A mesma pessoa ou organização pode assumir vários relacionamentos simultâneos sem duplicação.
                  </p>
                </div>
                {can('contacts.edit') && (
                  <SecondaryButton onClick={openNewRelModal}>
                    <Plus className="h-4 w-4" />
                    Adicionar Relacionamento
                  </SecondaryButton>
                )}
              </div>
              {contactRels.length === 0 ? (
                <p className="text-sm text-[#5E6C84]">Sem relacionamentos registados. Adicione um para classificar o papel comercial.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {contactRels.map((rel) => {
                    const relOwner = members.find((m) => m.id === rel.ownerMemberId);
                    return (
                      <div key={rel.id} className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-[#172B4D]">
                                {relTypeLabelMap[rel.relationshipType] || rel.relationshipType}
                              </span>
                              <span className="rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-medium text-[#172B4D]">
                                {partnerStatusLabelMap[rel.status] || rel.status}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#5E6C84]">
                              Origem: {rel.source || '—'} · Responsável: {relOwner?.fullName || 'Não atribuído'}
                            </p>
                          </div>
                          {can('contacts.edit') && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Editar relacionamento ${rel.relationshipType}`}
                                onClick={() => openEditRelModal(rel)}
                                className="rounded p-1 text-[#5E6C84] hover:bg-white hover:text-[#172B4D]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remover relacionamento ${rel.relationshipType}`}
                                onClick={() => void deleteRelationship(rel.id)}
                                className="rounded p-1 text-[#5E6C84] hover:bg-white hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                        {rel.nextAction && (
                          <p className="text-xs text-[#252A34]">
                            <span className="font-semibold">Próxima acção:</span> {rel.nextAction}
                          </p>
                        )}
                        {rel.notes && <p className="text-xs text-[#5E6C84]">{rel.notes}</p>}
                        {rel.relationshipType === 'potencial_parceiro' && can('partners.manage') && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => void activatePartner(selectedContact.id, { relationshipId: rel.id })}
                              className="rounded border border-[#0F9D58] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F9D58] hover:bg-[#F0FDF4]"
                            >
                              Activar como Parceiro Comercial
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'professional' && (
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-[#172B4D]">Informação Profissional</h2>
              <p className="text-xs text-[#5E6C84]">
                Profissão: {selectedContact.profession || '—'} · Cargo: {selectedContact.jobTitle || '—'}
              </p>
            </div>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <dt className="text-[11px] text-[#5E6C84]">Sector de actividade</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#172B4D]">{selectedContact.sector || '—'}</dd>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <dt className="text-[11px] text-[#5E6C84]">Origem do contacto</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#172B4D]">{selectedContact.source || '—'}</dd>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <dt className="text-[11px] text-[#5E6C84]">Localização</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#172B4D]">
                  {[selectedContact.municipality, selectedContact.province, selectedContact.country]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <dt className="text-[11px] text-[#5E6C84]">Interesses</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#172B4D]">
                  {selectedContact.interests.length > 0 ? selectedContact.interests.join(' · ') : '—'}
                </dd>
              </div>
              <div className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 sm:col-span-2">
                <dt className="text-[11px] text-[#5E6C84]">Etiquetas</dt>
                <dd className="mt-0.5 flex flex-wrap gap-1.5">
                  {selectedContact.tags.length === 0 ? (
                    <span className="text-sm text-[#5E6C84]">—</span>
                  ) : (
                    selectedContact.tags.map((tag) => (
                      <span key={tag} className="rounded-full bg-[#EEF1F5] px-2 py-0.5 text-[11px] font-medium text-[#172B4D]">
                        {tag}
                      </span>
                    ))
                  )}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#172B4D]">Histórico de Interacções</h2>
              <PrimaryButton onClick={() => setLogModalOpen(true)}>Nova Interacção</PrimaryButton>
            </div>
            {contactLogs.length === 0 ? (
              <p className="text-sm text-[#5E6C84]">Sem interacções registadas para este contacto.</p>
            ) : (
              <div className="divide-y divide-[#E8EBEF]">
                {contactLogs.map((l) => {
                  const linkedRel = l.relationshipId ? contactRels.find((r) => r.id === l.relationshipId) : null;
                  return (
                    <div key={l.id} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E6C84]">
                        <span className="font-semibold text-[#172B4D]">
                          {l.channel} · {l.direction === 'saida' ? 'Enviado' : 'Recebido'} · Resultado: {l.outcome}
                          {linkedRel ? ` · Relacionamento: ${relTypeLabelMap[linkedRel.relationshipType] || linkedRel.relationshipType}` : ''}
                        </span>
                        <span>{formatDatePT(l.occurredAt)}</span>
                      </div>
                      {l.subject && <p className="mt-1 text-sm font-medium text-[#172B4D]">{l.subject}</p>}
                      <p className="mt-0.5 text-sm text-[#252A34]">{l.summary}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}


        {activeTab === 'tasks' && (
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#172B4D]">Tarefas do Contacto</h2>
              <SecondaryButton
                onClick={async () => {
                  await createTask({
                    title: `Acompanhar ${selectedContact.fullName}`,
                    taskType: 'seguimento',
                    contactId: selectedContact.id,
                    dueDate: todayISO(),
                  });
                }}
              >
                Agendar Seguimento Hoje
              </SecondaryButton>
            </div>
            {contactTasks.length === 0 ? (
              <p className="text-sm text-[#5E6C84]">Nenhuma tarefa associada.</p>
            ) : (
              <div className="divide-y divide-[#E8EBEF]">
                {contactTasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-medium text-[#172B4D]">{t.title}</p>
                      <p className="text-xs text-[#5E6C84]">
                        {t.dueDate} às {t.dueTime} · {t.status}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#F96326]">{t.priority}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="space-y-6">
            {/* Secção de Parceiro Comercial & Indicações */}
            {(partnerRel || candidatePartnerRel || referralsMadeByPartner.length > 0 || referralsAsClient.length > 0) && (
              <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#172B4D]">Perfil de Parceiro & Atribuição de Rede</h2>
                    <p className="text-xs text-[#5E6C84]">
                      Dados de activação, formação, indicações originadas, vendas atribuídas e metas individuais.
                    </p>
                  </div>
                  {partnerRel && can('partners.manage') && partnerRel.status !== 'activo' && (
                    <PrimaryButton onClick={() => void activatePartner(selectedContact.id, { relationshipId: partnerRel.id })}>
                      Activar Parceiro
                    </PrimaryButton>
                  )}
                </div>

                {partnerRel && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-4 text-xs">
                    <div>
                      <p className="text-[#6B778C]">Estado de activação</p>
                      <select
                        aria-label="Estado do parceiro"
                        disabled={!can('partners.manage')}
                        value={partnerRel.status}
                        onChange={(e) => void updateRelationship(partnerRel.id, { status: e.target.value })}
                        className="mt-1 w-full rounded border border-[#CBD5E1] bg-white px-2 py-1 font-semibold text-[#172B4D]"
                      >
                        {partnerStatuses.map((ps) => (
                          <option key={ps.key} value={ps.key}>
                            {ps.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <p className="text-[#6B778C]">Data de inscrição / activação</p>
                      <p className="mt-1.5 font-semibold text-[#172B4D] tabular-nums">
                        {partnerRel.joinedAt ? formatDatePT(partnerRel.joinedAt) : '—'} ·{' '}
                        {partnerRel.activatedAt ? `Activo em ${formatDatePT(partnerRel.activatedAt)}` : 'Por activar'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#6B778C]">Origem do recrutamento</p>
                      <p className="mt-1.5 font-semibold text-[#172B4D]">{partnerRel.source || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[#6B778C]">Formação inicial</p>
                      <label className="mt-1.5 inline-flex items-center gap-2 font-semibold text-[#172B4D] cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!can('partners.manage')}
                          checked={partnerRel.trainingCompleted}
                          onChange={(e) =>
                            void updateRelationship(partnerRel.id, { trainingCompleted: e.target.checked })
                          }
                        />
                        <span>{partnerRel.trainingCompleted ? 'Concluída' : 'Pendente'}</span>
                      </label>
                    </div>
                  </div>
                )}

                {partnerPerf && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-[#E8EBEF] p-3">
                      <p className="text-[11px] text-[#6B778C]">Clientes Indicados</p>
                      <p className="mt-1 font-mono-num text-lg font-bold text-[#172B4D]">{partnerPerf.referredClients}</p>
                    </div>
                    <div className="rounded-lg border border-[#E8EBEF] p-3">
                      <p className="text-[11px] text-[#6B778C]">Oportunidades / Em negociação</p>
                      <p className="mt-1 font-mono-num text-lg font-bold text-[#172B4D]">
                        {partnerPerf.opportunitiesCreated} / {partnerPerf.inNegotiation}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E8EBEF] p-3">
                      <p className="text-[11px] text-[#6B778C]">Vendas Concretizadas / Perdidas</p>
                      <p className="mt-1 font-mono-num text-lg font-bold text-[#0F9D58]">
                        {partnerPerf.closedSales} <span className="text-xs text-[#6B778C]">({partnerPerf.lostSales} perd.)</span>
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E8EBEF] p-3">
                      <p className="text-[11px] text-[#6B778C]">Volume Originado (Conv.)</p>
                      <p className="mt-1 font-mono-num text-lg font-bold text-[#F96326]">
                        {formatCurrency(partnerPerf.salesVolume, dataset.workspace.currency)}{' '}
                        <span className="text-xs text-[#5E6C84]">({partnerPerf.conversionRate}%)</span>
                      </p>
                    </div>
                  </div>
                )}

                {partnerGoals.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-[#172B4D]">Metas Individuais do Parceiro</h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {partnerGoals.map((g) => {
                        const prog = computeGoalProgress(g, {
                          members: dataset.members,
                          relationships: dataset.contactRelationships,
                          referrals: dataset.referrals,
                          sales: dataset.sales,
                        });
                        return (
                          <div key={g.id} className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 text-xs">
                            <div className="flex justify-between font-semibold text-[#172B4D]">
                              <span>{g.title}</span>
                              <span className="tabular-nums">{prog.progressPercent}%</span>
                            </div>
                            <p className="text-[11px] text-[#5E6C84]">
                              {GOAL_METRIC_LABELS[g.metricKey]}: {prog.actualValue} / {prog.targetValue}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {referralsMadeByPartner.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-[#172B4D]">Clientes Indicados por este Parceiro</h3>
                    <div className="divide-y divide-[#E8EBEF] rounded-lg border border-[#E8EBEF]">
                      {referralsMadeByPartner.map((ref) => {
                        const client = contacts.find((c) => c.id === ref.clientContactId);
                        return (
                          <div key={ref.id} className="flex items-center justify-between px-3 py-2 text-xs">
                            <div>
                              <span className="font-semibold text-[#172B4D]">{client?.fullName || 'Cliente'}</span>
                              <span className="ml-2 text-[#6B778C]">· {formatDatePT(ref.referralDate)}</span>
                            </div>
                            <span className="rounded border border-[#CBD5E1] bg-[#F7F8FA] px-2 py-0.5 font-medium text-[#172B4D]">
                              {REFERRAL_STAGE_LABELS[ref.stageStatus] || ref.stageStatus}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {referralsAsClient.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-[#172B4D]">Origem de Indicação deste Cliente</h3>
                    <div className="divide-y divide-[#E8EBEF] rounded-lg border border-[#E8EBEF]">
                      {referralsAsClient.map((ref) => {
                        const partner = contacts.find((c) => c.id === ref.partnerContactId);
                        return (
                          <div key={ref.id} className="flex items-center justify-between px-3 py-2 text-xs">
                            <span>
                              Indicado por <strong className="text-[#172B4D]">{partner?.fullName || 'Parceiro'}</strong> em{' '}
                              {formatDatePT(ref.referralDate)}
                            </span>
                            <span className="font-medium text-[#F96326]">
                              {REFERRAL_STAGE_LABELS[ref.stageStatus] || ref.stageStatus}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'recommendations' && (
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#172B4D]">Recomendações Inteligentes</h2>
            {contactRecs.length === 0 ? (
              <p className="text-sm text-[#5E6C84]">Sem recomendações específicas pendentes para este contacto.</p>
            ) : (
              <div className="divide-y divide-[#E8EBEF]">
                {contactRecs.map((r) => (
                  <div key={r.id} className="py-3">
                    <p className="text-sm font-semibold text-[#172B4D]">{r.title}</p>
                    <p className="text-xs text-[#5E6C84]">{r.reason}</p>
                    <p className="mt-1 text-xs font-medium text-[#F96326]">Sugestão: {r.suggestedAction}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Modal Criar/Editar Relacionamento */}
        <Modal
          open={relModalOpen}
          onClose={() => setRelModalOpen(false)}
          title={editingRel ? 'Editar Relacionamento Comercial' : 'Adicionar Relacionamento Comercial'}
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (editingRel) {
                await updateRelationship(editingRel.id, {
                  ...relForm,
                  ownerMemberId: relForm.ownerMemberId || null,
                });
              } else {
                await createRelationship({
                  contactId: selectedContact.id,
                  ...relForm,
                  ownerMemberId: relForm.ownerMemberId || null,
                });
              }
              setRelModalOpen(false);
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel required>Tipo de relacionamento</FieldLabel>
                <select
                  required
                  className={inputClassName}
                  value={relForm.relationshipType}
                  onChange={(e) => setRelForm({ ...relForm, relationshipType: e.target.value })}
                >
                  {relationshipTypes.map((rt) => (
                    <option key={rt.key} value={rt.key}>
                      {rt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel required>Estado actual</FieldLabel>
                <select
                  required
                  className={inputClassName}
                  value={relForm.status}
                  onChange={(e) => setRelForm({ ...relForm, status: e.target.value })}
                >
                  {partnerStatuses.map((ps) => (
                    <option key={ps.key} value={ps.key}>
                      {ps.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Responsável</FieldLabel>
                <select
                  className={inputClassName}
                  value={relForm.ownerMemberId}
                  onChange={(e) => setRelForm({ ...relForm, ownerMemberId: e.target.value })}
                >
                  <option value="">Sem responsável</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>Origem deste relacionamento</FieldLabel>
                <input
                  className={inputClassName}
                  value={relForm.source}
                  onChange={(e) => setRelForm({ ...relForm, source: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Data de inscrição</FieldLabel>
                <input
                  type="date"
                  className={inputClassName}
                  value={relForm.joinedAt}
                  onChange={(e) => setRelForm({ ...relForm, joinedAt: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Próxima acção</FieldLabel>
                <input
                  className={inputClassName}
                  value={relForm.nextAction}
                  onChange={(e) => setRelForm({ ...relForm, nextAction: e.target.value })}
                />
              </div>
            </div>
            {(relForm.relationshipType === 'parceiro' || relForm.relationshipType === 'potencial_parceiro') && (
              <div className="space-y-2 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#172B4D]">
                  <input
                    type="checkbox"
                    checked={relForm.trainingCompleted}
                    onChange={(e) => setRelForm({ ...relForm, trainingCompleted: e.target.checked })}
                  />
                  Formação inicial de parceiro concluída
                </label>
                <input
                  placeholder="Notas de formação (ex: Sessão de onboarding e catálogo)"
                  className={inputClassName}
                  value={relForm.trainingNotes}
                  onChange={(e) => setRelForm({ ...relForm, trainingNotes: e.target.value })}
                />
              </div>
            )}
            <div>
              <FieldLabel>Observações</FieldLabel>
              <textarea
                rows={2}
                className={inputClassName}
                value={relForm.notes}
                onChange={(e) => setRelForm({ ...relForm, notes: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <GhostButton onClick={() => setRelModalOpen(false)}>Cancelar</GhostButton>
              <PrimaryButton type="submit">{editingRel ? 'Guardar Alterações' : 'Adicionar Relacionamento'}</PrimaryButton>
            </div>
          </form>
        </Modal>

        {/* Modais da vista de detalhes */}
        <Modal open={logModalOpen} onClose={() => setLogModalOpen(false)} title="Registar Interacção Comercial">
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await logCommunication({
                ...logForm,
                contactId: selectedContact.id,
                relationshipId: logForm.relationshipId || null,
              });
              setLogModalOpen(false);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Canal</FieldLabel>
                <select
                  className={inputClassName}
                  value={logForm.channel}
                  onChange={(e) => setLogForm({ ...logForm, channel: e.target.value })}
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Telefone">Telefone</option>
                  <option value="Email">Email</option>
                  <option value="Reunião Presencial">Reunião Presencial</option>
                  <option value="LinkedIn">LinkedIn</option>
                </select>
              </div>
              <div>
                <FieldLabel>Resultado</FieldLabel>
                <select
                  className={inputClassName}
                  value={logForm.outcome}
                  onChange={(e) => setLogForm({ ...logForm, outcome: e.target.value as typeof logForm.outcome })}
                >
                  <option value="positivo">Positivo</option>
                  <option value="neutro">Neutro</option>
                  <option value="sem_resposta">Sem resposta</option>
                  <option value="negativo">Negativo</option>
                </select>
              </div>
            </div>
            {contactRels.length > 0 && (
              <div>
                <FieldLabel>Relacionamento associado</FieldLabel>
                <select
                  className={inputClassName}
                  value={logForm.relationshipId}
                  onChange={(e) => setLogForm({ ...logForm, relationshipId: e.target.value })}
                >
                  <option value="">Geral do contacto</option>
                  {contactRels.map((r) => (
                    <option key={r.id} value={r.id}>
                      {relTypeLabelMap[r.relationshipType] || r.relationshipType}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <FieldLabel>Assunto</FieldLabel>
              <input
                className={inputClassName}
                value={logForm.subject}
                onChange={(e) => setLogForm({ ...logForm, subject: e.target.value })}
                placeholder="Ex: Chamada de diagnóstico"
              />
            </div>
            <div>
              <FieldLabel required>Resumo da interacção</FieldLabel>
              <textarea
                required
                rows={3}
                className={inputClassName}
                value={logForm.summary}
                onChange={(e) => setLogForm({ ...logForm, summary: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <GhostButton onClick={() => setLogModalOpen(false)}>Cancelar</GhostButton>
              <PrimaryButton type="submit">Guardar Interacção</PrimaryButton>
            </div>
          </form>
        </Modal>


        {/* Modal Criar/Editar Contacto — também acessível a partir da ficha de detalhe */}
        <ContactFormModal
          open={modalOpen && saveFeedback === null}
          editing={editing}
          form={form}
          onFormChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onClose={() => { if (saveFeedback !== 'saving') setModalOpen(false); }}
          onSave={handleSave}
          duplicateMatch={duplicateMatch}
          members={members}
          relationshipTypes={relationshipTypes}
        />
        <ContactSaveFeedbackModal status={saveFeedback} error={saveFeedbackError} onClose={closeSaveFeedback} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contactos"
        subtitle="Base única de pessoas e relacionamentos comerciais (clientes, parceiros, fornecedores e processos)."
        actions={
          <>
            <GhostButton onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              Importar Contactos
            </GhostButton>
            <GhostButton onClick={handleExport}>
              <Download className="h-4 w-4" />
              Exportar Excel
            </GhostButton>
            {can('contacts.create') && (
              <PrimaryButton onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Novo Contacto
              </PrimaryButton>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Pesquisar por nome, email, telefone, relacionamento..." />
        <select
          aria-label="Filtrar por relacionamento"
          className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm text-[#252A34]"
          value={relationshipFilter}
          onChange={(e) => { setRelationshipFilter(e.target.value); setPage(1); }}
        >
          <option value="">Todos os relacionamentos</option>
          {relationshipTypes.map((rt) => (
            <option key={rt.key} value={rt.key}>
              {rt.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por sector"
          className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm text-[#252A34]"
          value={sectorFilter}
          onChange={(e) => { setSectorFilter(e.target.value); setPage(1); }}
        >
          <option value="">Todos os sectores</option>
          {sectors.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          aria-label="Ordenar contactos"
          className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm text-[#252A34]"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
        >
          <option value="recent">Mais recentes</option>
          <option value="name">Nome (A-Z)</option>
          <option value="sector">Sector</option>
        </select>
        <button
          type="button"
          onClick={() => { setShowArchived((a) => !a); setPage(1); }}
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            showArchived ? 'border-[#172B4D] bg-[#172B4D] text-white' : 'border-[#E8EBEF] bg-white text-[#5E6C84]'
          }`}
        >
          {showArchived ? 'A ver arquivados' : 'Ver arquivados'}
        </button>
      </div>

      {paged.length === 0 ? (
        <EmptyState
          title="Nenhum contacto encontrado"
          description="Registe o seu primeiro contacto ou ajuste os filtros de relacionamento e sector."
          actionLabel={can('contacts.create') ? 'Criar Primeiro Contacto' : undefined}
          onAction={can('contacts.create') ? openCreateModal : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E8EBEF] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E8EBEF] bg-[#F7F8FA] text-xs font-semibold text-[#5E6C84]">
                <tr>
                  <th className="px-4 py-3">Nome completo & Relacionamentos</th>
                  <th className="px-4 py-3">Cargo & Sector</th>
                  <th className="px-4 py-3">Contactos</th>
                  <th className="px-4 py-3">Origem & Responsável</th>
                  <th className="px-4 py-3">Criado</th>
                  <th className="px-4 py-3 text-right">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EBEF]">
                {paged.map((c) => {
                  const cRels = relationships.filter((r) => r.contactId === c.id);
                  const owner = members.find((m) => m.id === c.ownerMemberId);
                  return (
                    <tr key={c.id} className="hover:bg-[#F7F8FA]">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedContactId(c.id);
                            setActiveTab('overview');
                          }}
                          className="font-semibold text-[#172B4D] hover:text-[#F96326] text-left"
                        >
                          {c.fullName}
                        </button>
                        {cRels.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {cRels.map((rel) => (
                              <span
                                key={rel.id}
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                  rel.relationshipType === 'parceiro'
                                    ? 'border-[#F96326]/40 bg-[#FFF5F0] text-[#C2410C]'
                                    : rel.relationshipType === 'cliente'
                                      ? 'border-[#0F9D58]/40 bg-[#F0FDF4] text-[#0F9D58]'
                                      : 'border-[#CBD5E1] bg-[#F7F8FA] text-[#5E6C84]'
                                }`}
                              >
                                {relTypeLabelMap[rel.relationshipType] || rel.relationshipType}
                              </span>
                            ))}
                          </div>
                        )}
                        {c.tags.length > 0 && (
                          <p className="mt-0.5 text-xs text-[#6B778C]">{c.tags.join(' · ')}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#252A34]">
                        <div className="font-medium">{c.jobTitle || '—'}</div>
                        <div className="text-[#6B778C]">{c.sector || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <div>{c.whatsapp || c.phone || '—'}</div>
                        <div className="text-[#6B778C]">{c.email || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5E6C84]">
                        <div>{c.source || '—'}</div>
                        {owner && <div className="text-[11px] text-[#6B778C]">{owner.fullName}</div>}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5E6C84] tabular-nums">{formatDatePT(c.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedContactId(c.id);
                              setActiveTab('overview');
                            }}
                            className="rounded-md px-2 py-1 text-xs font-medium text-[#172B4D] hover:bg-[#E8EBEF]"
                          >
                            Detalhes
                          </button>
                          {can('contacts.edit') && (
                            <button
                              type="button"
                              aria-label={`Editar ${c.fullName}`}
                              title="Editar contacto"
                              onClick={() => openEditModal(c)}
                              className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#FFF1E8] hover:text-[#F96326]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('contacts.edit') && (
                            <button
                              type="button"
                              aria-label={`Arquivar ${c.fullName}`}
                              onClick={() => void updateContact(c.id, { archived: !c.archived })}
                              className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#E8EBEF]"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {can('contacts.delete') && (
                            confirmDeleteId === c.id ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-1.5 py-0.5 text-[11px]">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteContact(c.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="font-semibold text-[#DC2626] hover:underline"
                                >
                                  Confirmar
                                </button>
                                <span className="text-[#94A3B8]">/</span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[#5E6C84] hover:underline"
                                >
                                  Não
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Eliminar ${c.fullName}`}
                                onClick={() => setConfirmDeleteId(c.id)}
                                className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <PaginationControls page={page} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      {/* Modal Criar/Editar Contacto (partilhado com a vista de detalhe) */}
      <ContactFormModal
          open={modalOpen && saveFeedback === null}
        editing={editing}
        form={form}
        onFormChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          onClose={() => { if (saveFeedback !== 'saving') setModalOpen(false); }}
        onSave={handleSave}
        duplicateMatch={duplicateMatch}
        members={members}
        relationshipTypes={relationshipTypes}
      />
        <ContactSaveFeedbackModal status={saveFeedback} error={saveFeedbackError} onClose={closeSaveFeedback} />

      {/* Modal Importação de contactos (CSV, Markdown, Word ou PDF) */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Importar Contactos" wide>
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F7F8FA] p-3">
            <span className="text-xs text-[#5E6C84]">Carregue um ficheiro `.csv`, `.md`, Word (`.docx`) ou `.pdf`, ou cole o texto abaixo:</span>
            <label className="cursor-pointer rounded-lg border border-[#E8EBEF] bg-white px-3 py-1.5 text-xs font-semibold text-[#172B4D] hover:bg-[#F7F8FA]">
              {importingFile ? 'A ler ficheiro…' : 'Escolher ficheiro'}
              <input
                type="file"
                accept={CONTACT_IMPORT_ACCEPT}
                className="hidden"
                disabled={importingFile}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  void handleImportFile(file);
                }}
              />
            </label>
          </div>
          {importFileName && !importFileError && (
            <p className="text-[11px] font-medium text-[#5E6C84]">{importFileName}</p>
          )}
          {importFileError && (
            <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2 text-[11px] text-[#B91C1C]">
              <strong>{importFileName ? `${importFileName} — ` : ''}</strong>{importFileError}
            </p>
          )}

          {/* Pré-análise: quantos já estão cadastrados e quantos são novos */}
          {importPreview && (
            <div className="rounded-xl border border-[#E8EBEF] bg-[#F7F8FA] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#172B4D]">Pré-análise da lista</span>
                <span className="text-[11px] text-[#5E6C84]">{importPreview.total} linha{importPreview.total === 1 ? '' : 's'} lida{importPreview.total === 1 ? '' : 's'}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="rounded-full border border-[#0F9D58]/40 bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-semibold text-[#0F9D58]">
                  {importPreview.fresh.length} novos
                </span>
                <span className="rounded-full border border-[#F96326]/40 bg-[#FFF5F0] px-2.5 py-1 text-[11px] font-semibold text-[#C2410C]">
                  {importPreview.registered.length} já cadastrados
                </span>
                {importPreview.repeated.length > 0 && (
                  <span className="rounded-full border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5E6C84]">
                    {importPreview.repeated.length} repetidos no ficheiro
                  </span>
                )}
                {importPreview.overLimit > 0 && (
                  <span className="rounded-full border border-[#F59E0B] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-semibold text-[#92400E]">
                    {importPreview.overLimit} acima do limite ({importPreview.limit})
                  </span>
                )}
              </div>
              {importPreview.registered.length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-[#E8EBEF] pt-2">
                  {importPreview.registered.slice(0, 6).map(({ rowName, contact }, index) => (
                    <li key={`${contact.id}-${index}`} className="flex items-center justify-between gap-3 text-[11px] text-[#5E6C84]">
                      <span className="truncate">{rowName || contact.fullName}</span>
                      <span className="shrink-0 font-semibold text-[#C2410C]">→ {contact.fullName}</span>
                    </li>
                  ))}
                  {importPreview.registered.length > 6 && (
                    <li className="text-[11px] font-medium text-[#8993A4]">
                      + {importPreview.registered.length - 6} já cadastrados
                    </li>
                  )}
                </ul>
              )}
              <div className="mt-2 space-y-1 border-t border-[#E8EBEF] pt-2 text-[11px] text-[#5E6C84]">
                <p>
                  Serão criados <strong className="text-[#0F9D58]">{importPreview.fresh.length}</strong> contactos novos
                  {importPreview.pendingRelationships > 0 && (
                    <>
                      {' '}e <strong>{importPreview.pendingRelationships}</strong> relacionamentos acrescentados aos já existentes
                    </>
                  )}
                  .
                </p>
                {!importPreview.canImport && (
                  <p className="font-semibold text-[#B91C1C]">
                    Todos os contactos desta lista já existem na base — nada será importado.
                  </p>
                )}
              </div>
            </div>
          )}
          {csvInput.trim().length > 0 && !importPreview && !importFileError && (
            <p className="rounded-lg border border-[#F59E0B] bg-[#FFFBEB] p-2 text-[11px] text-[#92400E]">
              Não foi possível ler esta lista. Use uma tabela com cabeçalho (Nome, Email, Telefone, Cargo, Sector…), blocos «Nome:/Email:/Telefone:» ou linhas com nome e email/telefone.
            </p>
          )}

          <div>
            <FieldLabel>Relacionamento desta importação</FieldLabel>
            <select
              aria-label="Relacionamento desta importação"
              className={inputClassName}
              value={importRelationshipType}
              onChange={(e) => setImportRelationshipType(e.target.value)}
            >
              <option value="">Sem relacionamento (só contactos)</option>
              {relationshipTypes.map((rt) => (
                <option key={rt.key} value={rt.key}>{rt.label}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[#5E6C84]">
              Com «Parceiro Comercial», cada linha cria a inscrição de parceiro (estado registado) e conta para a meta «Novos parceiros inscritos».
              Uma coluna <code>Relacionamento</code> no ficheiro (ex.: parceiro) tem prioridade sobre esta escolha; <code>Data de inscrição</code> é opcional.
            </p>
          </div>
          <p className="text-xs text-[#5E6C84]">
            Cabeçalho esperado: <code>Nome, Email, Telefone, Cargo, Sector, Provincia, Origem, Relacionamento, Data de inscrição</code>.
            Em documentos Markdown, Word ou PDF também são aceites blocos com <code>Nome:</code>, <code>Email:</code> e <code>Telefone:</code> ou linhas com nome, email e telefone.
          </p>
          <textarea
            rows={6}
            required
            className={inputClassName}
            placeholder={'Nome, Email, Telefone, Cargo, Sector, Provincia, Relacionamento\nJoão Baptista, joao@empresa.ao, +244 923 111 222, Director Geral, Comércio, Luanda, parceiro'}
            value={csvInput}
            onChange={(e) => {
              setCsvInput(e.target.value);
              // Edição manual volta a ler a caixa de texto (deixa de usar as linhas extraídas do ficheiro).
              setFileImportRows(null);
              setImportFileName('');
              setImportFileError('');
            }}
          />

          {/* Tarefa a fazer para os contactos importados */}
          <div className="rounded-xl border border-[#E8EBEF] bg-white p-3">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#F96326]"
                checked={importTaskEnabled}
                onChange={(e) => setImportTaskEnabled(e.target.checked)}
              />
              <span className="text-sm font-semibold text-[#172B4D]">Criar uma tarefa para cada contacto desta lista</span>
            </label>
            <p className="mt-1 pl-6 text-[11px] leading-snug text-[#5E6C84]">
              Define aqui a tarefa a ser feita (tipo, título, prioridade e prazo). Aparece no quadro de tarefas e na ficha de cada contacto.
            </p>
            {importTaskEnabled && (
              <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#E8EBEF] pt-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="import-task-scope">Aplicar a</FieldLabel>
                  <select
                    id="import-task-scope"
                    className={inputClassName}
                    value={importTaskScope}
                    onChange={(e) => setImportTaskScope(e.target.value as ImportTaskScope)}
                  >
                    <option value="novos">Só os contactos novos ({importPreview?.fresh.length ?? 0} tarefas)</option>
                    <option value="todos">Toda a lista — novos e já cadastrados ({importPreview?.taskTargets ?? 0} tarefas)</option>
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="import-task-type">Tipo de tarefa</FieldLabel>
                  <select
                    id="import-task-type"
                    className={inputClassName}
                    value={importTaskType}
                    onChange={(e) => setImportTaskType(e.target.value as Task['taskType'])}
                  >
                    {Object.entries(TASK_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="import-task-priority">Prioridade</FieldLabel>
                  <select
                    id="import-task-priority"
                    className={inputClassName}
                    value={importTaskPriority}
                    onChange={(e) => setImportTaskPriority(e.target.value as Task['priority'])}
                  >
                    {Object.entries(TASK_PRIORITY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="import-task-title">Título da tarefa</FieldLabel>
                  <input
                    id="import-task-title"
                    className={inputClassName}
                    value={importTaskTitle}
                    onChange={(e) => setImportTaskTitle(e.target.value)}
                    placeholder="Contactar {nome}"
                  />
                  <p className="mt-1 text-[11px] text-[#8993A4]">
                    Use <code>{'{nome}'}</code> para inserir o nome de cada contacto.
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="import-task-desc">Descrição</FieldLabel>
                  <textarea
                    id="import-task-desc"
                    rows={2}
                    className={inputClassName}
                    value={importTaskDescription}
                    onChange={(e) => setImportTaskDescription(e.target.value)}
                    placeholder="Objectivo do contacto, argumento de venda, contexto…"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="import-task-date">Data limite</FieldLabel>
                  <input
                    id="import-task-date"
                    type="date"
                    className={inputClassName}
                    value={importTaskDueDate}
                    onChange={(e) => setImportTaskDueDate(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="import-task-time">Hora</FieldLabel>
                  <input
                    id="import-task-time"
                    type="time"
                    className={inputClassName}
                    value={importTaskDueTime}
                    onChange={(e) => setImportTaskDueTime(e.target.value)}
                  />
                </div>
                <p className="text-[11px] text-[#5E6C84] sm:col-span-2">
                  Serão criadas <strong className="text-[#172B4D]">{importPreview?.taskTargets ?? 0}</strong> tarefas
                  {importTaskScope === 'todos' ? ' (incluindo os contactos já cadastrados).' : ' (só para os contactos novos).'}
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <GhostButton onClick={() => { setImportOpen(false); resetImportForm(); }}>Cancelar</GhostButton>
            <PrimaryButton type="submit" disabled={Boolean(importPreview && !importPreview.canImport)}>
              Importar Lista
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
