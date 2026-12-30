import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit3,
  Package,
  Plus,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT, todayISO } from '../../lib/formatters';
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
import { getWorkspaceRelationshipTypes } from '../intelligence/engine';
import { TasksBoard } from './TasksBoard';
import type { ContactRelationship, Product, Referral, Task } from '../../types/crm';

const TASK_TYPE_LABELS: Record<Task['taskType'], string> = {
  chamada: 'Chamada',
  reuniao: 'Reunião',
  seguimento: 'Seguimento',
  envio_proposta: 'Envio de proposta',
  contacto: 'Contacto',
  recrutamento_parceiro: 'Recrutamento de parceiro',
  acompanhamento_parceiro: 'Acompanhamento de parceiro',
  formacao: 'Formação',
  indicacao: 'Gestão de indicação',
  outra: 'Outra',
};

const PRIORITY_LABELS: Record<Task['priority'], string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
  urgente: 'Urgente',
};

const TASK_STATUS_LABELS: Record<'pendente' | 'em_andamento' | 'concluida' | 'cancelada', string> = {
  pendente: 'Pendente',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

const WEEKDAYS_PT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function OperationsPage({ modeView }: { modeView: 'tasks' | 'calendar' | 'products' }) {
  const { dataset, can, createTask, updateTask, createProduct, updateProduct, notificationTarget, clearNotificationTarget } = useCRM();
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'' | 'produto' | 'servico'>('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDay, setSelectedDay] = useState<string>(todayISO());

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    taskType: 'seguimento' as Task['taskType'],
    dueDate: todayISO(),
    dueTime: '10:00',
    priority: 'media' as Task['priority'],
    status: 'pendente' as 'pendente' | 'em_andamento' | 'concluida' | 'cancelada',
    contactId: '',
    relationshipId: '',
    referralId: '',
  });

  const [productForm, setProductForm] = useState({
    name: '',
    code: '',
    category: 'Serviços Digitais',
    businessArea: '',
    itemType: 'servico' as Product['itemType'],
    description: '',
    price: '',
    cost: '',
    currency: 'AOA',
    status: 'activo' as Product['status'],
    commercialConditions: '',
  });

  const today = todayISO();
  const tasks = dataset?.tasks ?? [];
  const products = dataset?.products ?? [];
  const contacts = dataset?.contacts ?? [];
  const relationships = dataset?.contactRelationships ?? [];
  const referrals = dataset?.referrals ?? [];
  const relTypeLabels = useMemo(() => {
    const list = getWorkspaceRelationshipTypes(dataset?.workspace);
    return Object.fromEntries(list.map((r) => [r.key, r.label]));
  }, [dataset?.workspace]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => (!areaFilter ? true : p.businessArea === areaFilter))
      .filter((p) => (!typeFilter ? true : p.itemType === typeFilter))
      .filter((p) => {
        if (!q) return true;
        return `${p.name} ${p.code} ${p.category} ${p.businessArea}`.toLowerCase().includes(q);
      });
  }, [products, areaFilter, typeFilter, search]);

  const calendarDays = useMemo(() => {
    const first = new Date(calMonth.year, calMonth.month, 1);
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
    // Monday = 0 ... Sunday = 6
    const startOffset = (first.getDay() + 6) % 7;
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i += 1) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mm = String(calMonth.month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ iso: `${calMonth.year}-${mm}-${dd}`, day: d });
    }
    return cells;
  }, [calMonth]);

  if (!dataset) return null;

  const openNewTask = (
    dateStr?: string,
    defaultStatus: 'pendente' | 'em_andamento' | 'concluida' = 'pendente'
  ) => {
    setEditingTask(null);
    setTaskForm({
      title: '',
      description: '',
      taskType: 'seguimento',
      dueDate: dateStr || today,
      dueTime: '10:00',
      priority: 'media',
      status: defaultStatus,
      contactId: dataset.contacts[0]?.id || '',
      relationshipId: '',
      referralId: '',
    });
    setTaskModalOpen(true);
  };

  const openEditTask = (t: Task) => {
    setEditingTask(t);
    setTaskForm({
      title: t.title,
      description: t.description || '',
      taskType: t.taskType,
      dueDate: t.dueDate || today,
      dueTime: t.dueTime || '10:00',
      priority: t.priority,
      status: t.status === 'atrasada' ? 'pendente' : t.status,
      contactId: t.contactId || '',
      relationshipId: t.relationshipId || '',
      referralId: t.referralId || '',
    });
    setTaskModalOpen(true);
  };

  useEffect(() => {
    if (!['tasks', 'calendar'].includes(notificationTarget?.module || '') || !notificationTarget?.recordId || modeView === 'products') return;
    const task = tasks.find((item) => item.id === notificationTarget.recordId);
    if (!task) return;
    openEditTask(task);
    clearNotificationTarget();
  }, [notificationTarget, tasks, modeView, clearNotificationTarget]);

  const openNewProduct = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      code: `PRD-${String(products.length + 1).padStart(3, '0')}`,
      category: 'Consultoria',
      businessArea: dataset.workspace.businessAreas[0] || '',
      itemType: 'servico',
      description: '',
      price: '',
      cost: '',
      currency: dataset.workspace.currency || 'AOA',
      status: 'activo',
      commercialConditions: '',
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProductForm({
      name: p.name,
      code: p.code || '',
      category: p.category || '',
      businessArea: p.businessArea || '',
      itemType: p.itemType,
      description: p.description || '',
      price: String(p.price ?? 0),
      cost: String(p.cost ?? 0),
      currency: p.currency || dataset.workspace.currency || 'AOA',
      status: p.status || 'activo',
      commercialConditions: p.commercialConditions || '',
    });
    setProductModalOpen(true);
  };

  if (modeView === 'products') {
    const areas = Array.from(
      new Set([...dataset.workspace.businessAreas, ...products.map((p) => p.businessArea).filter(Boolean)])
    );

    return (
      <div className="space-y-6">
        <PageHeader
          title="Produtos & Serviços"
          subtitle="Catálogo multi-área com preços, custos, margem e condições comerciais para propostas e oportunidades."
          actions={
            <PrimaryButton onClick={openNewProduct}>
              <Plus className="h-4 w-4" />
              Novo Item de Catálogo
            </PrimaryButton>
          }
        />

        <div className="flex flex-wrap items-center gap-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Pesquisar produto, código ou área..." />
          <select
            aria-label="Filtrar por área de negócio"
            className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm text-[#252A34]"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
          >
            <option value="">Todas as áreas</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por tipo"
            className="rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm text-[#252A34]"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as '' | 'produto' | 'servico')}
          >
            <option value="">Produtos e Serviços</option>
            <option value="servico">Apenas Serviços</option>
            <option value="produto">Apenas Produtos</option>
          </select>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState
            title="Catálogo vazio para este filtro"
            description="Adicione produtos ou serviços das diferentes áreas do negócio para associar a oportunidades e propostas."
            actionLabel="Adicionar Produto ou Serviço"
            onAction={openNewProduct}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((p) => {
              const marginPct = p.price > 0 ? Math.round(((p.price - p.cost) / p.price) * 100) : 0;
              return (
                <div
                  key={p.id}
                  className={`flex flex-col justify-between rounded-xl border border-[#E8EBEF] bg-white p-5 ${
                    p.status === 'inactivo' ? 'opacity-70' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[#6B778C]">
                          {p.code || 'SEM CÓDIGO'} · {p.itemType === 'produto' ? 'Produto' : 'Serviço'} ·{' '}
                          <span className={p.status === 'activo' ? 'text-[#0F9D58]' : 'text-[#6B778C]'}>
                            {p.status === 'activo' ? 'Activo' : 'Inactivo'}
                          </span>
                        </p>
                        <h3 className="mt-1 text-base font-bold text-[#172B4D]">{p.name}</h3>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {can('settings.manage') && (
                          <button
                            type="button"
                            aria-label={`Editar ${p.name}`}
                            onClick={() => openEditProduct(p)}
                            className="rounded-md p-1.5 text-[#5E6C84] hover:bg-[#F7F8FA] hover:text-[#172B4D]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <Package className="h-4 w-4 text-[#F96326] shrink-0" />
                      </div>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#5E6C84]">
                      {p.businessArea || p.category}
                    </p>
                    {p.description && <p className="mt-2 text-xs text-[#252A34] line-clamp-2">{p.description}</p>}
                  </div>
                  <div className="mt-4 border-t border-[#E8EBEF] pt-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="font-mono-num text-lg font-bold text-[#172B4D] whitespace-nowrap">
                        {formatCurrency(p.price, p.currency)}
                      </span>
                      <span className="text-xs text-[#5E6C84] tabular-nums whitespace-nowrap">
                        Custo: {formatCurrency(p.cost, p.currency)} · Margem {marginPct}%
                      </span>
                    </div>
                    {p.commercialConditions && (
                      <p className="mt-1.5 text-[11px] text-[#6B778C] line-clamp-1">{p.commercialConditions}</p>
                    )}
                    {can('settings.manage') && (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            void updateProduct(p.id, { status: p.status === 'activo' ? 'inactivo' : 'activo' })
                          }
                          className="text-[11px] font-semibold text-[#5E6C84] hover:text-[#F96326]"
                        >
                          {p.status === 'activo' ? 'Desactivar item' : 'Reactivar item'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Modal
          open={productModalOpen}
          onClose={() => setProductModalOpen(false)}
          title={editingProduct ? `Editar Item — ${editingProduct.name}` : 'Novo Produto ou Serviço'}
          wide
        >
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const payload = {
                ...productForm,
                price: Number(productForm.price) || 0,
                cost: Number(productForm.cost) || 0,
              };
              if (editingProduct) {
                await updateProduct(editingProduct.id, payload);
              } else {
                await createProduct(payload);
              }
              setProductModalOpen(false);
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FieldLabel required>Nome do produto / serviço</FieldLabel>
                <input
                  required
                  className={inputClassName}
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Código</FieldLabel>
                <input
                  className={inputClassName}
                  value={productForm.code}
                  onChange={(e) => setProductForm({ ...productForm, code: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Tipo</FieldLabel>
                <select
                  className={inputClassName}
                  value={productForm.itemType}
                  onChange={(e) => setProductForm({ ...productForm, itemType: e.target.value as Product['itemType'] })}
                >
                  <option value="servico">Serviço</option>
                  <option value="produto">Produto</option>
                </select>
              </div>
              <div>
                <FieldLabel>Área de negócio</FieldLabel>
                <input
                  list="sci-business-areas"
                  className={inputClassName}
                  value={productForm.businessArea}
                  onChange={(e) => setProductForm({ ...productForm, businessArea: e.target.value })}
                />
                <datalist id="sci-business-areas">
                  {dataset.workspace.businessAreas.map((a) => (
                    <option key={a} value={a} />
                  ))}
                </datalist>
              </div>
              <div>
                <FieldLabel>Categoria</FieldLabel>
                <input
                  className={inputClassName}
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel required>Preço base ({productForm.currency})</FieldLabel>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputClassName}
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Custo estimado ({productForm.currency})</FieldLabel>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={inputClassName}
                  value={productForm.cost}
                  onChange={(e) => setProductForm({ ...productForm, cost: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <FieldLabel>Descrição</FieldLabel>
                <textarea
                  rows={2}
                  className={inputClassName}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                />
              </div>
              <div>
                <FieldLabel>Estado no catálogo</FieldLabel>
                <select
                  className={inputClassName}
                  value={productForm.status}
                  onChange={(e) => setProductForm({ ...productForm, status: e.target.value as Product['status'] })}
                >
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <FieldLabel>Condições comerciais padrão</FieldLabel>
                <input
                  className={inputClassName}
                  placeholder="Ex: 50% na adjudicação e 50% na entrega"
                  value={productForm.commercialConditions}
                  onChange={(e) => setProductForm({ ...productForm, commercialConditions: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <GhostButton onClick={() => setProductModalOpen(false)}>Cancelar</GhostButton>
              <PrimaryButton type="submit">{editingProduct ? 'Guardar Alterações' : 'Guardar no Catálogo'}</PrimaryButton>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  if (modeView === 'calendar') {
    const selectedDayTasks = tasks
      .filter((t) => t.dueDate === selectedDay)
      .sort((a, b) => a.dueTime.localeCompare(b.dueTime));

    const prevMonth = () =>
      setCalMonth((prev) =>
        prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
      );
    const nextMonth = () =>
      setCalMonth((prev) =>
        prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
      );

    return (
      <div className="space-y-6">
        <PageHeader
          title="Agenda Comercial"
          subtitle="Visualização mensal de chamadas, reuniões, envios de proposta e compromissos de seguimento."
          actions={
            <PrimaryButton onClick={() => openNewTask(selectedDay)}>
              <Plus className="h-4 w-4" />
              Agendar Compromisso
            </PrimaryButton>
          }
        />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2 rounded-xl border border-[#E8EBEF] bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#172B4D]">
                {MONTHS_PT[calMonth.month]} {calMonth.year}
              </h2>
              <div className="flex items-center gap-1.5">
                <GhostButton
                  onClick={() => {
                    const n = new Date();
                    setCalMonth({ year: n.getFullYear(), month: n.getMonth() });
                    setSelectedDay(today);
                  }}
                >
                  Hoje
                </GhostButton>
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={prevMonth}
                  className="rounded-lg border border-[#E8EBEF] p-2 hover:bg-[#F7F8FA]"
                >
                  <ChevronLeft className="h-4 w-4 text-[#172B4D]" />
                </button>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={nextMonth}
                  className="rounded-lg border border-[#E8EBEF] p-2 hover:bg-[#F7F8FA]"
                >
                  <ChevronRight className="h-4 w-4 text-[#172B4D]" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6B778C] mb-1.5">
              {WEEKDAYS_PT.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-[#F7F8FA]/60" />;
                }
                const dayTasks = tasks.filter((t) => t.dueDate === cell.iso);
                const isSelected = cell.iso === selectedDay;
                const isToday = cell.iso === today;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDay(cell.iso!)}
                    className={`flex h-20 flex-col items-start justify-between rounded-lg border p-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#F96326] bg-[#FFF8F5]'
                        : isToday
                          ? 'border-[#172B4D] bg-white'
                          : 'border-[#E8EBEF] bg-white hover:bg-[#F7F8FA]'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isToday ? 'text-[#F96326]' : 'text-[#172B4D]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayTasks.length > 0 && (
                      <div className="w-full space-y-0.5">
                        {dayTasks.slice(0, 2).map((t) => (
                          <div
                            key={t.id}
                            className={`truncate rounded px-1 py-0.5 text-[10px] font-medium ${
                              t.status === 'concluida'
                                ? 'bg-[#E8EBEF] text-[#5E6C84] line-through'
                                : 'bg-[#172B4D] text-white'
                            }`}
                          >
                            {t.dueTime} {t.title}
                          </div>
                        ))}
                        {dayTasks.length > 2 && (
                          <div className="text-[10px] font-semibold text-[#F96326]">+{dayTasks.length - 2} mais</div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-[#E8EBEF] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8EBEF] pb-3">
              <div>
                <p className="text-xs font-medium text-[#6B778C]">Compromissos do dia</p>
                <h3 className="text-base font-bold text-[#172B4D]">{formatDatePT(selectedDay)}</h3>
              </div>
              <CalendarIcon className="h-4 w-4 text-[#F96326]" />
            </div>

            {selectedDayTasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B778C]">
                Sem tarefas agendadas para este dia.
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedDayTasks.map((t) => {
                  const contact = contacts.find((c) => c.id === t.contactId);
                  return (
                    <div key={t.id} className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold ${
                              t.status === 'concluida' ? 'line-through text-[#6B778C]' : 'text-[#172B4D]'
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5E6C84]">
                            {t.dueTime} · {TASK_TYPE_LABELS[t.taskType]}
                            {contact ? ` · ${contact.fullName}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditTask(t)}
                            aria-label={`Editar ${t.title}`}
                            className="rounded p-1 text-[#5E6C84] hover:bg-white hover:text-[#172B4D]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void updateTask(t.id, {
                                status: t.status === 'concluida' ? 'pendente' : 'concluida',
                              })
                            }
                            aria-label={t.status === 'concluida' ? 'Reabrir tarefa' : 'Concluir tarefa'}
                            className="text-[#172B4D] hover:text-[#F96326]"
                          >
                            {t.status === 'concluida' ? (
                              <CheckCircle2 className="h-4 w-4 text-[#0F9D58]" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <TaskFormModal
          open={taskModalOpen}
          isEditing={Boolean(editingTask)}
          onClose={() => setTaskModalOpen(false)}
          taskForm={taskForm}
          setTaskForm={setTaskForm}
          contacts={contacts}
          relationships={relationships}
          referrals={referrals}
          relTypeLabels={relTypeLabels}
          onSubmit={async () => {
            const payload = {
              ...taskForm,
              contactId: taskForm.contactId || null,
              relationshipId: taskForm.relationshipId || null,
              referralId: taskForm.referralId || null,
            };
            if (editingTask) {
              await updateTask(editingTask.id, payload);
            } else {
              await createTask(payload);
            }
            setTaskModalOpen(false);
          }}
        />
      </div>
    );
  }

  // Modo Tarefas — Quadro de Fluxo Kanban inspirado na referência
  return (
    <>
      <TasksBoard
        tasks={tasks}
        contacts={contacts}
        relationships={relationships}
        referrals={referrals}
        members={dataset.members}
        currentMemberId={dataset.currentMember.id}
        relTypeLabels={relTypeLabels}
        today={today}
        onNewTask={(defaults) => openNewTask(defaults?.date ?? today, defaults?.status ?? 'pendente')}
        onEditTask={openEditTask}
        onUpdateTask={updateTask}
      />

      <TaskFormModal
        open={taskModalOpen}
        isEditing={Boolean(editingTask)}
        onClose={() => setTaskModalOpen(false)}
        taskForm={taskForm}
        setTaskForm={setTaskForm}
        contacts={contacts}
        relationships={relationships}
        referrals={referrals}
        relTypeLabels={relTypeLabels}
        onSubmit={async () => {
          const payload = {
            ...taskForm,
            contactId: taskForm.contactId || null,
            relationshipId: taskForm.relationshipId || null,
            referralId: taskForm.referralId || null,
          };
          if (editingTask) {
            await updateTask(editingTask.id, payload);
          } else {
            await createTask(payload);
          }
          setTaskModalOpen(false);
        }}
      />
    </>
  );
}

function TaskFormModal({
  open,
  isEditing,
  onClose,
  taskForm,
  setTaskForm,
  contacts,
  relationships,
  referrals,
  relTypeLabels,
  onSubmit,
}: {
  open: boolean;
  isEditing: boolean;
  onClose: () => void;
  taskForm: {
    title: string;
    description: string;
    taskType: Task['taskType'];
    dueDate: string;
    dueTime: string;
    priority: Task['priority'];
    status: 'pendente' | 'em_andamento' | 'concluida' | 'cancelada';
    contactId: string;
    relationshipId: string;
    referralId: string;
  };
  setTaskForm: React.Dispatch<React.SetStateAction<typeof taskForm>>;
  contacts: Array<{ id: string; fullName: string; archived: boolean }>;
  relationships: ContactRelationship[];
  referrals: Referral[];
  relTypeLabels: Record<string, string>;
  onSubmit: () => Promise<void>;
}) {
  return (
    <Modal open={open} onClose={onClose} title={isEditing ? 'Editar Tarefa' : 'Agendar Nova Tarefa'}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void onSubmit();
        }}
      >
        <div>
          <FieldLabel required>Título da tarefa</FieldLabel>
          <input
            required
            className={inputClassName}
            placeholder="Ex: Ligar para confirmar aprovação da proposta"
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Tipo</FieldLabel>
            <select
              className={inputClassName}
              value={taskForm.taskType}
              onChange={(e) => setTaskForm({ ...taskForm, taskType: e.target.value as Task['taskType'] })}
            >
              {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel>Prioridade</FieldLabel>
            <select
              className={inputClassName}
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as Task['priority'] })}
            >
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel required>Data</FieldLabel>
            <input
              required
              type="date"
              className={inputClassName}
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Hora</FieldLabel>
            <input
              type="time"
              className={inputClassName}
              value={taskForm.dueTime}
              onChange={(e) => setTaskForm({ ...taskForm, dueTime: e.target.value })}
            />
          </div>
          <div>
            <FieldLabel>Contacto associado</FieldLabel>
            <select
              className={inputClassName}
              value={taskForm.contactId}
              onChange={(e) => setTaskForm({ ...taskForm, contactId: e.target.value })}
            >
              <option value="">Opcional...</option>
              {contacts
                .filter((c) => !c.archived)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <FieldLabel>Relacionamento comercial (opcional)</FieldLabel>
            <select
              className={inputClassName}
              value={taskForm.relationshipId}
              onChange={(e) => setTaskForm({ ...taskForm, relationshipId: e.target.value })}
            >
              <option value="">Geral...</option>
              {relationships
                .filter((r) => !taskForm.contactId || r.contactId === taskForm.contactId)
                .map((r) => {
                  const c = contacts.find((ct) => ct.id === r.contactId);
                  return (
                    <option key={r.id} value={r.id}>
                      {c?.fullName ? `${c.fullName} — ` : ''}{relTypeLabels[r.relationshipType] ?? r.relationshipType} ({r.status})
                    </option>
                  );
                })}
            </select>
          </div>
          <div>
            <FieldLabel>Indicação associada (opcional)</FieldLabel>
            <select
              className={inputClassName}
              value={taskForm.referralId}
              onChange={(e) => setTaskForm({ ...taskForm, referralId: e.target.value })}
            >
              <option value="">Opcional...</option>
              {referrals.map((ref) => {
                const partner = contacts.find((c) => c.id === ref.partnerContactId);
                const client = contacts.find((c) => c.id === ref.clientContactId);
                return (
                  <option key={ref.id} value={ref.id}>
                    {client?.fullName ?? 'Cliente'} (por {partner?.fullName ?? 'Parceiro'})
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <FieldLabel>Estado da tarefa</FieldLabel>
            <select
              className={inputClassName}
              value={taskForm.status}
              onChange={(e) =>
                setTaskForm({
                  ...taskForm,
                  status: e.target.value as 'pendente' | 'em_andamento' | 'concluida' | 'cancelada',
                })
              }
            >
              {Object.entries(TASK_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <FieldLabel>Notas / Preparação</FieldLabel>
          <textarea
            rows={2}
            className={inputClassName}
            value={taskForm.description}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
          />
        </div>
        <div className="flex justify-end gap-2">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <PrimaryButton type="submit">{isEditing ? 'Guardar Alterações' : 'Agendar Tarefa'}</PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
