import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Copy, Mail, MessageCircle, RefreshCw, Send, UserRound } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { formatCurrency, formatDatePT, todayISO } from '../../lib/formatters';
import { FieldLabel, GhostButton, Modal, PrimaryButton, SecondaryButton, inputClassName } from '../../components/ui/Primitives';
import { computePartnerPerformance, getWorkspacePartnerStatuses } from '../intelligence/engine';
import { PARTNER_JOURNEY_STAGES } from './rules';
import { renderPartnerScript, selectPartnerScripts } from './partnerScripts';
import type { ContactRelationship, ReferralStageStatus } from '../../types/crm';

type MessageChannel = 'whatsapp' | 'email';

const REFERRAL_LABELS: Record<ReferralStageStatus, string> = {
  indicado: 'Indicado',
  oportunidade: 'Oportunidade criada',
  em_negociacao: 'Em negociação',
  concretizada: 'Venda concretizada',
  perdida: 'Perdida',
};

function buildPartnerMessage(input: {
  channel: MessageChannel;
  variant: number;
  name: string;
  ownerName?: string;
  statusLabel?: string;
  hasSales?: boolean;
}): { subject: string; body: string } {
  const firstName = input.name.trim().split(/\s+/)[0] || "Parceiro";
  const subject = "Seguimento da parceria com " + input.name;
  if (input.channel === "email") {
    const messages = [
      "Ol\u00e1 " + input.name + ", espero que esteja bem.\n\nTeve oportunidade de analisar a nossa proposta de parceria? Que dia desta semana lhe seria conveniente para conversarmos?\n\nCumprimentos,",
      "Bom dia, " + input.name + ".\n\nQuero perceber como podemos tornar esta parceria \u00fatil para si. Que informa\u00e7\u00e3o ou apoio gostaria de receber nesta fase?\n\nCumprimentos,",
      "Ol\u00e1 " + input.name + ".\n\nPodemos marcar uma conversa breve para alinharmos os pr\u00f3ximos passos? Indique-me um dia e hor\u00e1rio que lhe convenham.\n\nCumprimentos,"
    ];
    return { subject, body: messages[input.variant % messages.length] };
  }
  const ownerName = (input.ownerName || "").trim();
  const approachBody = [
    "Ol\u00e1, *" + firstName + "*! Tudo bem?",
    "",
    ownerName
      ? "O meu nome \u00e9 *" + ownerName + "* e, a partir de agora, serei o respons\u00e1vel por acompanhar a sua jornada como parceiro."
      : "A partir de agora, fa\u00e7o parte da equipa que vai acompanhar a sua jornada como parceiro.",
    "",
    "O seu cadastro foi realizado com sucesso e j\u00e1 se encontra *aprovado*! Actualmente, est\u00e1 na etapa *" + (input.statusLabel || "Registado") + "*.",
    "",
    "O pr\u00f3ximo passo \u00e9 participar na nossa forma\u00e7\u00e3o, agendada para *quarta-feira, 16 de Dezembro, \u00e0s 21h*. Ser\u00e1 um momento importante para conhecer melhor o funcionamento da parceria e preparar-se para iniciar as suas primeiras vendas.",
    "",
    input.hasSales
      ? "As vendas j\u00e1 registadas ao seu perfil est\u00e3o a ser acompanhadas de perto e quero garantir que tem todo o apoio necess\u00e1rio para continuar a crescer."
      : "Neste momento, ainda n\u00e3o existem vendas atribu\u00eddas ao seu perfil, mas vamos trabalhar para que d\u00ea os primeiros passos.",
    "",
    "*Tem disponibilidade para conversarmos sobre esta pr\u00f3xima etapa?*"
  ].join("\n");
  const manualBody = [
    "Excelente, *" + firstName + "*!",
    "",
    "Quero aproveitar este contacto para lhe enviar o *Manual do Parceiro*, um material de apoio que prepar\u00e1mos para o ajudar a compreender melhor o Clube de Parceiros Dona Flores e tirar o m\u00e1ximo proveito desta parceria.",
    "",
    "Nele encontrar\u00e1 informa\u00e7\u00f5es sobre o funcionamento do clube, o sistema de comiss\u00f5es, as ferramentas dispon\u00edveis e algumas orienta\u00e7\u00f5es para desenvolver a sua actividade comercial.",
    "",
    "O nosso pr\u00f3ximo passo ser\u00e1 a forma\u00e7\u00e3o de quarta-feira, \u00e0s 21h. Nesse encontro, vamos aprofundar o funcionamento da parceria, mostrar como trabalhar com os nossos produtos, identificar oportunidades de venda e apresentar estrat\u00e9gias para conquistar os primeiros clientes.",
    "",
    "A minha recomenda\u00e7\u00e3o \u00e9 que fa\u00e7a uma primeira leitura do manual antes da forma\u00e7\u00e3o, para que possa chegar ao encontro com uma vis\u00e3o mais clara e aproveitar melhor o conte\u00fado.",
    "",
    "*Posso contar com a sua participa\u00e7\u00e3o na quarta-feira?*",
    "",
    "Qualquer d\u00favida que surgir durante a leitura, pode partilh\u00e1-la comigo. Estarei dispon\u00edvel para o acompanhar neste in\u00edcio!"
  ].join("\n");
  const messages = [
    approachBody,
    manualBody,
    "Ol\u00e1 " + firstName + "! Quero perceber como podemos tornar esta parceria \u00fatil para si. Que informa\u00e7\u00e3o ou apoio precisa neste momento?",
    "Ol\u00e1 " + firstName + "! Podemos marcar uma conversa breve para alinharmos os pr\u00f3ximos passos? Diga-me um dia e hor\u00e1rio que lhe convenham."
  ];
  return { subject, body: messages[input.variant % messages.length] };
}
function makeWhatsAppNumber(value: string, country: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (country.trim().toLowerCase() === 'angola' && digits.startsWith('0') && digits.length === 10) digits = `244${digits.slice(1)}`;
  if (country.trim().toLowerCase() === 'angola' && digits.length === 9) digits = `244${digits}`;
  return digits;
}

export function PartnerDetailsModal({
  relationshipId,
  onClose,
}: {
  relationshipId: string | null;
  onClose: () => void;
}) {
  const { dataset, notify } = useCRM();
  const relationship = dataset?.contactRelationships.find((item) => item.id === relationshipId) as ContactRelationship | undefined;
  const contact = dataset?.contacts.find((item) => item.id === relationship?.contactId);
  const [messageChannel, setMessageChannel] = useState<MessageChannel>('whatsapp');
  const [messageVariant, setMessageVariant] = useState(0);
  const [messageText, setMessageText] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [copied, setCopied] = useState(false);
  const messageTemplateKeyRef = useRef('');

  const relatedData = useMemo(() => {
    if (!dataset || !relationship || !contact) return null;
    const referrals = dataset.referrals
      .filter((item) => item.partnerContactId === contact.id)
      .sort((a, b) => b.referralDate.localeCompare(a.referralDate));
    const linkedSaleIds = new Set(referrals.map((item) => item.saleId).filter(Boolean));
    const sales = dataset.sales
      .filter((sale) => sale.referredByContactId === contact.id || linkedSaleIds.has(sale.id))
      .sort((a, b) => b.saleDate.localeCompare(a.saleDate));
    const tasks = dataset.tasks
      .filter((task) => (task.contactId === contact.id || task.relationshipId === relationship.id) && !['concluida', 'cancelada'].includes(task.status))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const today = todayISO();
    const pendingChecklist = [
      !relationship.registrationValidated && 'Validar cadastro',
      !relationship.integrationCompleted && 'Concluir integração',
      !relationship.preparationCompleted && 'Concluir preparação comercial',
      !relationship.trainingCompleted && 'Concluir capacitação',
    ].filter((item): item is string => Boolean(item));
    const pendingReferrals = referrals.filter((item) => ['indicado', 'oportunidade', 'em_negociacao'].includes(item.stageStatus));
    const unpaidSales = sales.filter((sale) => ['pendente', 'parcial'].includes(sale.status));
    const pending = [
      ...pendingChecklist,
      ...tasks.map((task) => `${task.status === 'atrasada' || (task.dueDate && task.dueDate < today) ? 'Tarefa vencida' : 'Tarefa'}: ${task.title} (${task.dueDate ? formatDatePT(task.dueDate) : 'sem data'})`),
      ...pendingReferrals.slice(0, 3).map((referral) => `Indicação: ${REFERRAL_LABELS[referral.stageStatus]}`),
      ...unpaidSales.slice(0, 3).map((sale) => `Venda ${sale.saleNumber}: saldo ${formatCurrency(Math.max(0, sale.finalAmount - sale.paidAmount), sale.currency || dataset.workspace.currency)}`),
    ];
    const statusCounts = {
      pago: sales.filter((sale) => sale.status === 'pago').length,
      parcial: sales.filter((sale) => sale.status === 'parcial').length,
      pendente: sales.filter((sale) => sale.status === 'pendente').length,
      cancelada: sales.filter((sale) => sale.status === 'cancelada').length,
    };
    const salesSummary = sales.length === 0
      ? 'ainda não há vendas atribuídas'
      : `${sales.length} venda(s): ${statusCounts.pago} paga(s), ${statusCounts.parcial} parcial(is), ${statusCounts.pendente} pendente(s)${statusCounts.cancelada ? ` e ${statusCounts.cancelada} cancelada(s)` : ''}`;
    const journeyStage = PARTNER_JOURNEY_STAGES.find((stage) => stage.key === (relationship.journeyStage || 'validar_migracao'))?.label || 'Etapa por validar';
    const status = getWorkspacePartnerStatuses(dataset.workspace).find((item) => item.key === relationship.status)?.label || relationship.status;
    const performance = computePartnerPerformance({
      contacts: dataset.contacts,
      relationships: dataset.contactRelationships,
      referrals: dataset.referrals,
      sales: dataset.sales,
      logs: dataset.communicationLogs,
    }).find((row) => row.relationship.id === relationship.id);
    return { referrals, sales, tasks, pendingChecklist, pendingReferrals, unpaidSales, pending, statusCounts, salesSummary, journeyStage, status, performance };
  }, [dataset, relationship, contact]);

  /** Scripts da página Comunicação → Scripts aplicáveis a parceiros (canal preferido primeiro). */
  const partnerScripts = useMemo(() => {
    const all = selectPartnerScripts(dataset?.scripts ?? []);
    const wanted = messageChannel === 'whatsapp' ? /whats/i : /mail/i;
    const byChannel = all.filter((script) => wanted.test(script.channel));
    return byChannel.length ? byChannel : all;
  }, [dataset, messageChannel]);

  const messageInput = useMemo(() => {
    if (!dataset || !contact || !relatedData) return null;
    const ownerName =
      dataset.members.find((member) => member.id === relationship?.ownerMemberId)?.fullName ||
      dataset.currentMember?.fullName ||
      '';
    const subject = 'Seguimento da parceria com ' + contact.fullName;
    const script = partnerScripts.length ? partnerScripts[messageVariant % partnerScripts.length] : null;
    if (script) {
      return {
        subject,
        source: script.title,
        body: renderPartnerScript(script.message, {
          nome: contact.fullName,
          primeiroNome: contact.fullName.trim().split(/\s+/)[0] || 'Parceiro',
          responsavel: ownerName,
          estado: relatedData.status,
          etapa: relatedData.journeyStage,
          empresa: '',
          sector: contact.sector,
        }),
      };
    }
    return {
      source: null,
      ...buildPartnerMessage({
        channel: messageChannel,
        variant: messageVariant,
        name: contact.fullName,
        ownerName,
        statusLabel: relatedData.status,
        hasSales: relatedData.sales.length > 0,
      }),
    };
  }, [dataset, contact, relatedData, relationship, messageChannel, messageVariant, partnerScripts]);

  useEffect(() => {
    if (!messageInput) return;
    const templateKey = `${relationship?.id || ''}:${contact?.id || ''}:${messageChannel}:${messageVariant}:${messageInput.source || 'interno'}`;
    if (messageTemplateKeyRef.current === templateKey) return;
    messageTemplateKeyRef.current = templateKey;
    setMessageText(messageInput.body);
    setEmailSubject(messageInput.subject);
    setCopied(false);
  }, [messageInput, relationship?.id, contact?.id, messageChannel, messageVariant]);

  if (!dataset || !relationship || !contact || !relatedData) return null;

  const openMessageApp = () => {
    if (messageChannel === 'whatsapp') {
      const phone = makeWhatsAppNumber(contact.whatsapp || contact.phone, contact.country);
      if (!phone) {
        notify('error', 'Este parceiro ainda não tem número de telefone ou WhatsApp registado.');
        return;
      }
      const url = new URL(`https://wa.me/${phone}`);
      url.searchParams.set('text', messageText);
      window.open(url.toString(), '_blank', 'noopener,noreferrer');
      return;
    }
    if (!contact.email) {
      notify('error', 'Este parceiro ainda não tem email registado.');
      return;
    }
    const url = `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(messageText)}`;
    window.location.href = url;
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      notify('success', 'Mensagem copiada.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('error', 'Não foi possível copiar a mensagem neste navegador.');
    }
  };

  const reformulateMessage = () =>
    setMessageVariant((variant) => (variant + 1) % (partnerScripts.length > 0 ? partnerScripts.length : 4));
  const phone = contact.whatsapp || contact.phone;
  const totalSales = relatedData.sales.reduce((sum, sale) => sum + Number(sale.finalAmount || 0), 0);
  const dueAmount = relatedData.unpaidSales.reduce((sum, sale) => sum + Math.max(0, sale.finalAmount - sale.paidAmount), 0);

  return (
    <Modal open onClose={onClose} title={`Parceiro: ${contact.fullName}`} subtitle="Resumo da jornada, pendências, vendas e mensagem de acompanhamento." wide>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E8EBEF] bg-[#F7F8FA] p-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#172B4D] text-sm font-bold text-white">
            {contact.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || <UserRound className="h-5 w-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-[#172B4D]">{contact.fullName}</p>
            <p className="mt-0.5 truncate text-xs text-[#5E6C84]">{contact.jobTitle || contact.profession || contact.sector || 'Parceiro comercial'}</p>
          </div>
          <span className="rounded-full bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1E3A8A]">{relatedData.journeyStage}</span>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${relationship.status === 'activo' ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#FFF7ED] text-[#9A3412]'}`}>{relatedData.status}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Indicações', relatedData.performance?.referredClients ?? relatedData.referrals.length],
            ['Oportunidades', relatedData.performance?.opportunitiesCreated ?? 0],
            ['Vendas', relatedData.sales.length],
            ['Volume', formatCurrency(totalSales, dataset.workspace.currency)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-[#E8EBEF] bg-white p-3">
              <p className="text-[11px] text-[#6B778C]">{label}</p>
              <p className="mt-1 truncate text-sm font-bold text-[#172B4D]">{value}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-[#E8EBEF] p-4">
            <h3 className="text-sm font-bold text-[#172B4D]">Contacto e jornada</h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3"><dt className="text-[#6B778C]">Email</dt><dd className="break-all text-right text-[#172B4D]">{contact.email || 'Não registado'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[#6B778C]">Telefone / WhatsApp</dt><dd className="text-right text-[#172B4D]">{phone || 'Não registado'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[#6B778C]">Inscrição</dt><dd className="text-right text-[#172B4D]">{relationship.joinedAt ? formatDatePT(relationship.joinedAt) : '—'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[#6B778C]">Responsável</dt><dd className="text-right text-[#172B4D]">{dataset.members.find((member) => member.id === relationship.ownerMemberId)?.fullName || 'Não atribuído'}</dd></div>
            </dl>
          </section>

          <section className="rounded-xl border border-[#E8EBEF] p-4">
            <h3 className="text-sm font-bold text-[#172B4D]">Pendências</h3>
            {relatedData.pending.length === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-xs text-[#047857]"><CheckCircle2 className="h-4 w-4" />Sem pendências registadas.</p>
            ) : (
              <ul className="mt-3 max-h-36 space-y-2 overflow-y-auto text-xs text-[#5E6C84]">
                {relatedData.pending.slice(0, 7).map((item, index) => <li key={`${index}-${item}`} className="flex gap-2"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F96326]" />{item}</li>)}
              </ul>
            )}
          </section>
        </div>

        <section className="rounded-xl border border-[#E8EBEF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h3 className="text-sm font-bold text-[#172B4D]">Estado das vendas</h3><p className="mt-0.5 text-xs text-[#6B778C]">{relatedData.salesSummary}</p></div>
            {dueAmount > 0 && <span className="rounded-full bg-[#FFF7ED] px-2.5 py-1 text-xs font-semibold text-[#9A3412]">Saldo em aberto: {formatCurrency(dueAmount, dataset.workspace.currency)}</span>}
          </div>
          {relatedData.sales.length > 0 ? (
            <div className="mt-3 divide-y divide-[#E8EBEF]">
              {relatedData.sales.slice(0, 4).map((sale) => (
                <div key={sale.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                  <div><span className="font-semibold text-[#172B4D]">{sale.saleNumber}</span><span className="ml-2 text-[#6B778C]">{formatDatePT(sale.saleDate)}</span></div>
                  <div className="flex items-center gap-2"><span className="capitalize text-[#6B778C]">{sale.status === 'pago' ? 'Paga' : sale.status === 'parcial' ? 'Parcial' : sale.status === 'pendente' ? 'Pendente' : 'Cancelada'}</span><span className="font-semibold text-[#172B4D]">{formatCurrency(sale.finalAmount, sale.currency || dataset.workspace.currency)}</span></div>
                </div>
              ))}
            </div>
          ) : <p className="mt-3 text-xs text-[#6B778C]">Ainda não há vendas atribuídas a este parceiro.</p>}
          {relatedData.referrals.length > 0 && <p className="mt-2 border-t border-[#E8EBEF] pt-2 text-[11px] text-[#6B778C]">Indicações: {relatedData.referrals.slice(0, 4).map((referral) => `${REFERRAL_LABELS[referral.stageStatus]} (${dataset.contacts.find((item) => item.id === referral.clientContactId)?.fullName || 'cliente'})`).join(' · ')}</p>}
        </section>

        <section className="rounded-xl border border-[#E8EBEF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-sm font-bold text-[#172B4D]">Mensagem personalizada</h3><p className="mt-0.5 text-xs text-[#6B778C]">{messageInput?.source ? <>Texto vindo do script «{messageInput.source}» (Comunicação → Scripts) — revise antes de enviar.</> : 'Revise e edite o texto antes de abrir a aplicação.'}</p></div>
            <div className="flex rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] p-1">
              <button type="button" aria-pressed={messageChannel === 'whatsapp'} onClick={() => { setMessageChannel('whatsapp'); setMessageVariant(0); }} className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold ${messageChannel === 'whatsapp' ? 'bg-white text-[#15803D] shadow-sm' : 'text-[#6B778C]'}`}><MessageCircle className="h-3.5 w-3.5" />WhatsApp</button>
              <button type="button" aria-pressed={messageChannel === 'email'} onClick={() => { setMessageChannel('email'); setMessageVariant(0); }} className={`flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold ${messageChannel === 'email' ? 'bg-white text-[#315AA6] shadow-sm' : 'text-[#6B778C]'}`}><Mail className="h-3.5 w-3.5" />Email</button>
            </div>
          </div>
          {messageChannel === 'email' && <div className="mt-4"><FieldLabel htmlFor="partner-email-subject">Assunto</FieldLabel><input id="partner-email-subject" className={inputClassName} value={emailSubject} onChange={(event) => setEmailSubject(event.target.value)} /></div>}
          <div className="mt-3"><FieldLabel htmlFor="partner-message">Mensagem</FieldLabel><textarea id="partner-message" rows={6} className={inputClassName} value={messageText} onChange={(event) => { setMessageText(event.target.value); setCopied(false); }} /></div>
          <div className="mt-3 flex flex-wrap justify-between gap-2">
            <SecondaryButton onClick={reformulateMessage}><RefreshCw className="h-4 w-4" />Reformular</SecondaryButton>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={() => void copyMessage()}>{copied ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? 'Copiada' : 'Copiar mensagem'}</SecondaryButton>
              <PrimaryButton onClick={openMessageApp}><Send className="h-4 w-4" />{messageChannel === 'whatsapp' ? 'Abrir WhatsApp' : 'Abrir email'}</PrimaryButton>
            </div>
          </div>
        </section>

        <div className="flex justify-end"><GhostButton onClick={onClose}>Fechar</GhostButton></div>
      </div>
    </Modal>
  );
}
