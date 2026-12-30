import React, { useEffect, useState } from 'react';
import { Link2, MessageCircle } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { authFetch } from '../../lib/supabase';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import { GhostButton, Modal, PrimaryButton, inputClassName } from '../../components/ui/Primitives';
import type { CommissionWithdrawal } from '../../types/crm';

type KycLinkStatus = {
  state: 'sem_link' | 'activo' | 'expirado' | 'consumido' | 'revogado';
  expiresAt: string | null;
  consumedAt: string | null;
  revokedAt: string | null;
  createdAt: string | null;
};

const STATE_LABELS: Record<KycLinkStatus['state'], string> = {
  sem_link: 'Nenhum link gerado',
  activo: 'Link activo — aguarda preenchimento do parceiro',
  expirado: 'Link expirado — gere um novo',
  consumido: 'Dados recebidos pelo parceiro (link já usado)',
  revogado: 'Link revogado — gere um novo se necessário',
};

async function linkFetch<T>(url: string, method: string): Promise<T> {
  const res = await authFetch(url, { method });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error || 'Não foi possível concluir a operação.');
  return body as T;
}

/**
 * Via externa do primeiro saque: gera o link público (7 dias, um único uso)
 * para o parceiro preencher os dados A–D sem login. O link em texto só é
 * mostrado uma vez, imediatamente após a geração — depois disso apenas o
 * estado pode ser consultado (a BD guarda só o hash do token).
 */
export function WithdrawalKycLinkModal({
  withdrawal,
  onClose,
}: {
  withdrawal: CommissionWithdrawal | null;
  onClose: () => void;
}) {
  const { dataset, mode, notify } = useCRM();
  const [status, setStatus] = useState<KycLinkStatus | null>(null);
  const [rawUrl, setRawUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<'generate' | 'revoke' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!withdrawal) return;
    setRawUrl(null);
    setError('');
    setStatus(null);
    if (mode === 'demo') {
      setError('O link externo só funciona em modo servidor (com Supabase configurado). No modo demonstração, use o preenchimento interno.');
      return;
    }
    let active = true;
    void linkFetch<KycLinkStatus>(`/api/crm/commission-withdrawals/${withdrawal.id}/kyc-link`, 'GET')
      .then((result) => {
        if (active) setStatus(result);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Não foi possível consultar o estado do link.');
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withdrawal?.id, mode]);

  if (!dataset || !withdrawal) return null;

  const currency = dataset.workspace.currency || 'AOA';
  const partner = dataset.contacts.find((c) => c.id === withdrawal.partnerContactId);
  const partnerName = partner?.fullName ?? 'Parceiro';
  const isDemo = mode === 'demo';
  const whatsappDigits = String(partner?.whatsapp || partner?.phone || '').replace(/\D/g, '');
  const whatsappNumber = whatsappDigits.length === 9 && whatsappDigits.startsWith('9') ? `244${whatsappDigits}` : whatsappDigits;
  const whatsappText = rawUrl
    ? encodeURIComponent(
        `Olá ${partnerName.split(/\s+/)[0] || '_parceiro'}, tudo bem? Para podermos pagar o seu primeiro saque de ${formatCurrency(withdrawal.amount, currency)}, complete os seus dados (identificação, contactos e conta de recebimento) neste link pessoal: ${rawUrl} — válido por 7 dias e de uso único. Não partilhe o link. Obrigado!`
      )
    : '';

  const handleGenerate = async () => {
    setBusy('generate');
    setError('');
    try {
      const result = await linkFetch<{ path: string; link: KycLinkStatus }>(
        `/api/crm/commission-withdrawals/${withdrawal.id}/kyc-link`,
        'POST'
      );
      setRawUrl(`${window.location.origin}${result.path}`);
      setStatus(result.link);
      notify('success', 'Link do primeiro saque gerado. Copie-o ou envie por WhatsApp antes de fechar esta janela.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível gerar o link.');
    } finally {
      setBusy(null);
    }
  };

  const handleRevoke = async () => {
    setBusy('revoke');
    setError('');
    try {
      const result = await linkFetch<KycLinkStatus>(`/api/crm/commission-withdrawals/${withdrawal.id}/kyc-link/revoke`, 'POST');
      setStatus(result);
      setRawUrl(null);
      notify('success', 'Link revogado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível revogar o link.');
    } finally {
      setBusy(null);
    }
  };

  const handleCopy = async () => {
    if (!rawUrl) return;
    try {
      await navigator.clipboard.writeText(rawUrl);
      notify('success', 'Link copiado.');
    } catch {
      setError('Não foi possível copiar automaticamente. Seleccione e copie o link manualmente.');
    }
  };

  return (
    <Modal
      open={Boolean(withdrawal)}
      onClose={onClose}
      title="Link do Primeiro Saque (parceiro)"
      subtitle={`${partnerName} · ${formatCurrency(withdrawal.amount, currency)} · válido 7 dias, um único uso`}
    >
      <div className="space-y-4">
        <p className="rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2 text-xs leading-5 text-[#5E6C84]">
          Envie este link ao parceiro para ele preencher, sem conta nem senha, os dados de identificação e recebimento
          (secções A–D) do primeiro saque. Ao submeter, a requisição fica “Dados completos — aguarda pagamento”.
          Alternativamente, continue a preencher internamente pelo botão “Completar dados do 1.º saque”.
        </p>

        {status && (
          <p className="text-sm text-[#344563]">
            <span className="font-semibold text-[#172B4D]">Estado:</span> {STATE_LABELS[status.state]}
            {status.state === 'activo' && status.expiresAt ? <> · expira a {formatDatePT(status.expiresAt)}</> : null}
            {status.state === 'consumido' && status.consumedAt ? <> · em {formatDatePT(status.consumedAt)}</> : null}
          </p>
        )}

        {rawUrl && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#172B4D]" htmlFor="kyc-link-url">
              Link para o parceiro (copie ou envie agora — não poderá ser recuperado depois de fechar)
            </label>
            <input id="kyc-link-url" className={inputClassName} readOnly value={rawUrl} onFocus={(e) => e.target.select()} />
            <div className="mt-2 flex flex-wrap gap-2">
              <PrimaryButton onClick={() => void handleCopy()}>
                <span className="inline-flex items-center gap-1.5"><Link2 className="h-4 w-4" /> Copiar link</span>
              </PrimaryButton>
              {whatsappNumber.length >= 9 ? (
                <a
                  href={`https://wa.me/${whatsappNumber}?text=${whatsappText}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E8EBEF] bg-white px-3.5 py-2 text-sm font-medium text-[#252A34] hover:bg-[#F7F8FA]"
                >
                  <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
                </a>
              ) : (
                <p className="text-xs text-[#8993A4]">Parceiro sem WhatsApp registado — use “Copiar link”.</p>
              )}
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">{error}</p>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-[#F1F3F6] pt-4">
          <GhostButton onClick={onClose}>Fechar</GhostButton>
          {status?.state === 'activo' && (
            <GhostButton onClick={() => void handleRevoke()} disabled={busy !== null}>
              {busy === 'revoke' ? 'A revogar...' : 'Revogar link'}
            </GhostButton>
          )}
          <PrimaryButton onClick={() => void handleGenerate()} disabled={busy !== null || isDemo}>
            {busy === 'generate' ? 'A gerar...' : status && status.state !== 'sem_link' ? 'Gerar novo link' : 'Gerar link'}
          </PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}
