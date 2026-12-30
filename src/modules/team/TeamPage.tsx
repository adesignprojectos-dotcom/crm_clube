import React, { useMemo, useState } from 'react';
import { Download, Pencil, Phone, Plus, UserCheck, UserX } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { EmptyState, FieldLabel, GhostButton, Modal, PrimaryButton, inputClassName } from '../../components/ui/Primitives';
import { exportRowsToExcel, formatDatePT } from '../../lib/formatters';
import { ROLE_LABELS } from '../../lib/rbac';
import type { AttendanceShift, RoleType, WorkspaceMember } from '../../types/crm';

function memberAccessLabel(member: WorkspaceMember): { label: string; className: string } {
  if (member.userId) return { label: 'Com acesso', className: 'bg-[#ECFDF5] text-[#047857]' };
  if (member.status === 'convidado') return { label: 'Convite pendente', className: 'bg-[#FFFBEB] text-[#B45309]' };
  return { label: 'Sem acesso', className: 'bg-[#F1F3F7] text-[#6B778C]' };
}

const STATUS_LABELS: Record<WorkspaceMember['status'], string> = {
  ativo: 'Activo',
  convidado: 'Convidado',
  inativo: 'Inactivo',
};

export function TeamPage() {
  const { dataset, can, registerTeamMember, inviteMember, updateMember, notify } = useCRM();
  const [registerOpen, setRegisterOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<WorkspaceMember | null>(null);
  const [detailMemberId, setDetailMemberId] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    position: '',
    phone: '',
    shiftId: '',
    teamName: '',
    role: 'vendedor' as RoleType,
    supervisorMemberId: '',
    grantAccess: false,
    invitedEmail: '',
  });
  const [editForm, setEditForm] = useState({
    fullName: '', position: '', phone: '', shiftId: '', teamName: '',
    role: 'vendedor' as RoleType, status: 'ativo' as WorkspaceMember['status'],
    supervisorMemberId: '', invitedEmail: '',
  });

  const shifts: AttendanceShift[] = dataset?.workspace.strategyConfig.shifts ?? [];
  const positions: string[] = dataset?.workspace.strategyConfig.positions ?? [];
  const canManage = can('users.manage');
  const members = useMemo(() => dataset?.members ?? [], [dataset?.members]);
  const detailMember = detailMemberId ? members.find((member) => member.id === detailMemberId) ?? null : null;

  if (!dataset) return null;

  const shiftName = (shiftId?: string | null) => shifts.find((shift) => shift.id === shiftId)?.name ?? '';
  const supervisorName = (member: WorkspaceMember) =>
    member.supervisorMemberId ? members.find((item) => item.id === member.supervisorMemberId)?.fullName ?? '' : '';

  const openRegister = () => {
    setForm({
      fullName: '', position: '', phone: '', shiftId: '', teamName: '',
      role: 'vendedor', supervisorMemberId: '', grantAccess: false, invitedEmail: '',
    });
    setRegisterOpen(true);
  };

  const openEdit = (member: WorkspaceMember) => {
    setEditForm({
      fullName: member.fullName,
      position: member.position ?? '',
      phone: member.phone ?? '',
      shiftId: member.shiftId ?? '',
      teamName: member.teamName ?? '',
      role: member.role,
      status: member.status,
      supervisorMemberId: member.supervisorMemberId ?? '',
      invitedEmail: member.invitedEmail && member.invitedEmail !== 'sem-acesso' ? member.invitedEmail : '',
    });
    setEditingMember(member);
  };

  const submitRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    if (form.grantAccess) {
      if (!form.invitedEmail.trim()) { notify('error', 'Informe o email de acesso para criar o convite.'); return; }
      await inviteMember({
        fullName: form.fullName,
        invitedEmail: form.invitedEmail,
        role: form.role,
        teamName: form.teamName,
        supervisorMemberId: form.supervisorMemberId || null,
      });
    } else {
      await registerTeamMember({
        fullName: form.fullName,
        position: form.position,
        phone: form.phone,
        shiftId: form.shiftId || null,
        teamName: form.teamName,
        role: form.role,
        supervisorMemberId: form.supervisorMemberId || null,
      });
    }
    setRegisterOpen(false);
  };

  const submitEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingMember) return;
    const patch: Partial<WorkspaceMember> = {
      fullName: editForm.fullName.trim(),
      position: editForm.position,
      phone: editForm.phone,
      shiftId: editForm.shiftId || null,
      teamName: editForm.teamName,
      role: editForm.role,
      status: editForm.status,
      supervisorMemberId: editForm.supervisorMemberId || null,
    };
    if (editForm.invitedEmail.trim() && editForm.invitedEmail.trim() !== editingMember.invitedEmail) {
      patch.invitedEmail = editForm.invitedEmail.trim();
      if (editingMember.status === 'ativo' && !editingMember.userId) patch.status = 'convidado';
    }
    await updateMember(editingMember.id, patch);
    setEditingMember(null);
  };

  const exportTeamExcel = () => {
    const rows = members.map((member) => ({
      Colaborador: member.fullName,
      Cargo: member.position || '',
      Turno: shiftName(member.shiftId) || 'Horário geral',
      'Perfil de acesso': ROLE_LABELS[member.role],
      Estado: STATUS_LABELS[member.status],
      Acesso: memberAccessLabel(member).label,
      Telefone: member.phone || '',
      Email: member.invitedEmail && member.invitedEmail !== 'sem-acesso' ? member.invitedEmail : '',
      Equipa: member.teamName || '',
      Supervisor: supervisorName(member) || '',
    }));
    exportRowsToExcel(`equipa-${dataset.workspace.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`, 'Equipa', rows);
    notify('success', 'Equipa exportada em Excel.');
  };

  const detailTasks = detailMember ? dataset.tasks.filter((task) => task.ownerMemberId === detailMember.id) : [];
  const detailAttendance = detailMember ? dataset.attendanceRecords.filter((record) => record.memberId === detailMember.id) : [];
  const detailReports = detailMember ? dataset.partnerDailyReports.filter((report) => report.memberId === detailMember.id) : [];
  const detailSales = detailMember ? dataset.sales.filter((sale) => sale.ownerMemberId === detailMember.id) : [];

  const positionSelect = (value: string, onChange: (value: string) => void, id?: string) => (
    <select id={id} className={inputClassName} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Sem cargo definido</option>
      {positions.map((position) => <option key={position} value={position}>{position}</option>)}
      {value && !positions.includes(value) && <option value={value}>{value}</option>}
    </select>
  );

  const shiftSelect = (value: string, onChange: (value: string) => void, id?: string) => (
    <select id={id} className={inputClassName} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Horário geral</option>
      {shifts.map((shift) => <option key={shift.id} value={shift.id}>{shift.name}</option>)}
      {value && !shifts.some((shift) => shift.id === value) && <option value={value}>Turno removido</option>}
    </select>
  );

  const supervisorSelect = (value: string, onChange: (value: string) => void, excludeId?: string, id?: string) => (
    <select id={id} className={inputClassName} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Sem supervisor</option>
      {members.filter((member) => member.id !== excludeId).map((member) => (
        <option key={member.id} value={member.id}>{member.fullName}</option>
      ))}
    </select>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#172B4D]">Equipa</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#5E6C84]">Cadastre colaboradores — com ou sem acesso ao sistema — e acompanhe tarefas, assiduidade e relatórios de cada um.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <GhostButton onClick={exportTeamExcel}><Download className="h-4 w-4" />Exportar Excel</GhostButton>
          {canManage && <PrimaryButton onClick={openRegister}><Plus className="h-4 w-4" />Adicionar à equipa</PrimaryButton>}
        </div>
      </div>

      {members.length === 0 ? (
        <EmptyState
          title="Ainda não há colaboradores"
          description="Adicione membros da equipa para atribuir tarefas, acompanhar assiduidade e registos."
          actionLabel={canManage ? 'Adicionar à equipa' : undefined}
          onAction={canManage ? openRegister : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E8EBEF] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F7F8FA] text-xs text-[#5E6C84]">
              <tr>
                <th className="px-4 py-3">Colaborador</th>
                <th className="px-4 py-3">Cargo</th>
                <th className="px-4 py-3">Turno</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Acesso</th>
                <th className="px-4 py-3">Estado</th>
                {canManage && <th className="px-4 py-3 text-right">Acções</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EBEF]">
              {members.map((member) => {
                const access = memberAccessLabel(member);
                return (
                  <tr key={member.id} className="hover:bg-[#F7F8FA]">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => setDetailMemberId(member.id)} className="text-left">
                        <span className="block font-semibold text-[#172B4D] hover:text-[#315AA6]">{member.fullName}</span>
                        <span className="mt-0.5 flex items-center gap-1 text-xs text-[#6B778C]">
                          {member.phone && <Phone className="h-3 w-3" />}
                          {member.phone || member.teamName || '—'}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#5E6C84]">{member.position || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#5E6C84]">{shiftName(member.shiftId) || 'Horário geral'}</td>
                    <td className="px-4 py-3 text-xs text-[#5E6C84]">{ROLE_LABELS[member.role]}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${access.className}`}>
                        {member.userId ? <UserCheck className="h-3 w-3" /> : <UserX className="h-3 w-3" />}
                        {access.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-[#5E6C84]">{STATUS_LABELS[member.status]}</td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <GhostButton onClick={() => openEdit(member)}><Pencil className="h-3.5 w-3.5" />Editar</GhostButton>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Registo */}
      <Modal open={registerOpen} onClose={() => setRegisterOpen(false)} title="Adicionar à equipa" subtitle="Colaboradores sem acesso ficam activos para tarefas, assiduidade e relatórios, mas não iniciam sessão.">
        <form className="space-y-4" onSubmit={(event) => void submitRegister(event)}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldLabel required>Nome completo</FieldLabel>
              <input required className={inputClassName} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} />
            </div>
            <div>
              <FieldLabel>Cargo</FieldLabel>
              {positionSelect(form.position, (value) => setForm({ ...form, position: value }), 'register-position')}
            </div>
            <div>
              <FieldLabel>Turno</FieldLabel>
              {shiftSelect(form.shiftId, (value) => setForm({ ...form, shiftId: value }), 'register-shift')}
            </div>
            <div>
              <FieldLabel>Telefone</FieldLabel>
              <input type="tel" className={inputClassName} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+244 9XX XXX XXX" />
            </div>
            <div>
              <FieldLabel>Equipa</FieldLabel>
              <input className={inputClassName} value={form.teamName} onChange={(event) => setForm({ ...form, teamName: event.target.value })} placeholder="Ex: Equipa Comercial" />
            </div>
            <div>
              <FieldLabel>Perfil (se um dia receber acesso)</FieldLabel>
              <select className={inputClassName} value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as RoleType })}>
                {Object.entries(ROLE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel>Supervisor</FieldLabel>
              {supervisorSelect(form.supervisorMemberId, (value) => setForm({ ...form, supervisorMemberId: value }), undefined, 'register-supervisor')}
            </div>
          </div>
          <label className="flex items-start gap-2.5 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-3 text-xs text-[#5E6C84]">
            <input type="checkbox" className="mt-0.5" checked={form.grantAccess} onChange={(event) => setForm({ ...form, grantAccess: event.target.checked })} />
            <span><span className="font-semibold text-[#172B4D]">Dar acesso ao sistema</span> — cria um convite por email em vez de um registo sem acesso.</span>
          </label>
          {form.grantAccess && (
            <div>
              <FieldLabel required>Email de acesso</FieldLabel>
              <input required type="email" className={inputClassName} value={form.invitedEmail} onChange={(event) => setForm({ ...form, invitedEmail: event.target.value })} />
            </div>
          )}
          <div className="flex justify-end gap-2 border-t border-[#E8EBEF] pt-4">
            <GhostButton onClick={() => setRegisterOpen(false)}>Cancelar</GhostButton>
            <PrimaryButton type="submit">{form.grantAccess ? 'Enviar convite' : 'Adicionar à equipa'}</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Modal Edição */}
      <Modal open={Boolean(editingMember)} onClose={() => setEditingMember(null)} title={`Editar — ${editingMember?.fullName ?? ''}`} wide>
        {editingMember && (
          <form className="space-y-4" onSubmit={(event) => void submitEdit(event)}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FieldLabel required>Nome completo</FieldLabel>
                <input required className={inputClassName} value={editForm.fullName} onChange={(event) => setEditForm({ ...editForm, fullName: event.target.value })} />
              </div>
              <div>
                <FieldLabel>Cargo</FieldLabel>
                {positionSelect(editForm.position, (value) => setEditForm({ ...editForm, position: value }), 'edit-position')}
              </div>
              <div>
                <FieldLabel>Telefone</FieldLabel>
                <input type="tel" className={inputClassName} value={editForm.phone} onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })} />
              </div>
              <div>
                <FieldLabel>Turno</FieldLabel>
                {shiftSelect(editForm.shiftId, (value) => setEditForm({ ...editForm, shiftId: value }), 'edit-shift')}
              </div>
              <div>
                <FieldLabel>Equipa</FieldLabel>
                <input className={inputClassName} value={editForm.teamName} onChange={(event) => setEditForm({ ...editForm, teamName: event.target.value })} />
              </div>
              <div>
                <FieldLabel>Perfil de acesso</FieldLabel>
                <select className={inputClassName} value={editForm.role} onChange={(event) => setEditForm({ ...editForm, role: event.target.value as RoleType })}>
                  {Object.entries(ROLE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </div>
              <div>
                <FieldLabel>Estado</FieldLabel>
                <select className={inputClassName} value={editForm.status} onChange={(event) => setEditForm({ ...editForm, status: event.target.value as WorkspaceMember['status'] })}>
                  <option value="ativo">Activo</option>
                  <option value="convidado">Convidado</option>
                  <option value="inativo">Inactivo</option>
                </select>
              </div>
              <div>
                <FieldLabel>Supervisor</FieldLabel>
                {supervisorSelect(editForm.supervisorMemberId, (value) => setEditForm({ ...editForm, supervisorMemberId: value }), editingMember.id, 'edit-supervisor')}
              </div>
              <div className="sm:col-span-2">
                <FieldLabel>Email de acesso {editingMember.userId ? '(conta activa)' : '(preencher para enviar convite)'}</FieldLabel>
                <input type="email" className={inputClassName} value={editForm.invitedEmail} onChange={(event) => setEditForm({ ...editForm, invitedEmail: event.target.value })} placeholder={editingMember.userId ? 'Conta já associada' : 'ex: pessoa@empresa.com'} disabled={Boolean(editingMember.userId)} />
                {!editingMember.userId && <p className="mt-1 text-[11px] text-[#6B778C]">Ao guardar com um email válido, o colaborador passa a constar como convite pendente até aceitar o acesso.</p>}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E8EBEF] pt-4">
              <GhostButton onClick={() => setEditingMember(null)}>Cancelar</GhostButton>
              <PrimaryButton type="submit">Guardar</PrimaryButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Detalhe do colaborador */}
      <Modal open={Boolean(detailMember)} onClose={() => setDetailMemberId(null)} title={detailMember?.fullName ?? ''} subtitle={detailMember ? `${detailMember.position || 'Sem cargo'} · ${shiftName(detailMember.shiftId) || 'Horário geral'} · ${ROLE_LABELS[detailMember.role]}` : undefined} wide>
        {detailMember && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Tarefas', detailTasks.length],
                ['Pendentes', detailTasks.filter((task) => task.status === 'pendente' || task.status === 'em_andamento' || task.status === 'atrasada').length],
                ['Dias de assiduidade', detailAttendance.length],
                ['Relatórios enviados', detailReports.length],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6B778C]">{label}</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-[#172B4D]">{value}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border border-[#E8EBEF] px-3 py-2"><p className="text-[10px] font-semibold uppercase tracking-wide text-[#6B778C]">Vendas</p><p className="mt-0.5 text-base font-bold text-[#172B4D]">{detailSales.length}</p></div>
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#172B4D]">Tarefas atribuídas</h3>
              {detailTasks.length === 0 ? <p className="mt-2 text-xs text-[#6B778C]">Sem tarefas atribuídas.</p> : (
                <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
                  {detailTasks.slice(0, 20).map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#E8EBEF] px-3 py-2 text-xs">
                      <span className="min-w-0 truncate font-medium text-[#172B4D]">{task.title}</span>
                      <span className="shrink-0 text-[#6B778C]">{formatDatePT(task.dueDate)} · {task.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#172B4D]">Últimos registos de assiduidade</h3>
              {detailAttendance.length === 0 ? <p className="mt-2 text-xs text-[#6B778C]">Sem registos de assiduidade.</p> : (
                <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto">
                  {detailAttendance.slice(0, 15).map((record) => (
                    <li key={record.id} className="flex items-center justify-between rounded-lg border border-[#E8EBEF] px-3 py-2 text-xs">
                      <span className="font-medium text-[#172B4D]">{formatDatePT(record.workDate)}</span>
                      <span className="text-[#6B778C]">
                        {record.startedAt ? new Date(record.startedAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '—'}
                        {record.endedAt ? ` → ${new Date(record.endedAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}` : ' (em curso)'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
