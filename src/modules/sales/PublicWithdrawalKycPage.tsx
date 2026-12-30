import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { formatCurrency, formatDatePT } from '../../lib/formatters';
import { PrimaryButton } from '../../components/ui/Primitives';
import { getWithdrawalRequestValidationError } from '../partners/rules';
import { emptyWithdrawalKycForm, WithdrawalKycFields, type WithdrawalKycFormValues } from './WithdrawalKycForm';

type PublicKycData = {
  partnerName: string;
  amount: number;
  currency: string;
  requestDate: string;
  expiresAt: string | null;
  prefill: Partial<WithdrawalKycFormValues>;
};

const FALLBACK_INVALID = 'Este link é inválido ou expirou. Peça um novo link à equipa SCI.';

/**
 * Página pública (sem login) do link do primeiro saque. O token na URL é a
 * credencial: carrega apenas o mínimo necessário e submete as secções A–D
 * para a requisição já criada pelo staff. Guardar NÃO paga o saque.
 */
export function PublicWithdrawalKycPage({ token }: { token: string }) {
  const [data, setData] = useState<PublicKycData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<WithdrawalKycFormValues>(emptyWithdrawalKycForm);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch(`/api/public/withdrawal-kyc/${encodeURIComponent(token)}`);
        const body = (await res.json().catch(() => ({}))) as PublicKycData & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setLoadError(body.error || FALLBACK_INVALID);
          return;
        }
        setData(body);
        setForm((prev) => ({ ...prev, ...body.prefill }));
      } catch {
        if (active) setLoadError('Não foi possível carregar este formulário. Verifique a sua ligação e tente novamente.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const set = (patch: Partial<WithdrawalKycFormValues>) => setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const validationError = getWithdrawalRequestValidationError(
      { ...form, partnerContactId: 'link-publico', amount: data.amount },
      { isFirstWithdrawal: true, availableBalance: data.amount }
    );
    if (validationError) {
      setError(validationError);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`/api/public/withdrawal-kyc/${encodeURIComponent(token)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        if (res.status === 404) {
          setData(null);
          setLoadError(body.error || FALLBACK_INVALID);
          return;
        }
        setError(body.error || 'Não foi possível guardar os dados. Tente novamente.');
        return;
      }
      setDone(true);
    } catch {
      setError('Não foi possível guardar os dados. Verifique a sua ligação e tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] px-4 py-6 text-[#252A34] sm:py-10">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#172B4D] text-sm font-bold text-white">SCI</div>
          <div>
            <p className="text-base font-bold tracking-tight text-[#172B4D]">Clube de Parceiros</p>
            <p className="text-xs text-[#6B778C]">Dados do primeiro saque</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-[#6B778C]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0F7A43]" /> Ligação segura
          </span>
        </div>

        <section className="rounded-2xl border border-[#E8EBEF] bg-white p-5 shadow-[0_8px_30px_rgba(23,43,77,0.06)] sm:p-8">
          {loading ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center" role="status">
              <Loader2 className="h-6 w-6 animate-spin text-[#F96326]" />
              <p className="text-sm text-[#5E6C84]">A carregar o formulário…</p>
            </div>
          ) : loadError || !data ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center" role="alert">
              <AlertCircle className="h-10 w-10 text-[#DC2626]" strokeWidth={1.8} />
              <h1 className="text-lg font-bold text-[#172B4D]">Link indisponível</h1>
              <p className="max-w-md text-sm leading-relaxed text-[#5E6C84]">{loadError || FALLBACK_INVALID}</p>
            </div>
          ) : done ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center" role="status">
              <CheckCircle2 className="h-12 w-12 text-[#16A34A]" strokeWidth={1.8} />
              <h1 className="text-xl font-bold text-[#172B4D]">Dados recebidos</h1>
              <p className="max-w-md text-sm leading-relaxed text-[#5E6C84]">
                Obrigado, {data.partnerName}. Os seus dados foram guardados e o saque de{' '}
                <strong className="text-[#172B4D]">{formatCurrency(data.amount, data.currency)}</strong> está habilitado para
                pagamento. Este passo não significa que o pagamento já foi feito — a nossa equipa vai registá-lo e enviar-lhe o
                comprovativo.
              </p>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-bold text-[#172B4D]">Complete os dados do seu primeiro saque</h1>
              <p className="mt-2 text-sm leading-relaxed text-[#5E6C84]">
                Olá, <strong className="text-[#172B4D]">{data.partnerName}</strong>. Para podermos pagar o seu saque de{' '}
                <strong className="text-[#172B4D]">{formatCurrency(data.amount, data.currency)}</strong>
                {data.requestDate ? <> (pedido de {formatDatePT(data.requestDate)})</> : null}, precisamos de confirmar a sua
                identidade e a conta de recebimento. Preencha as secções A–D — guardar estes dados{' '}
                <strong className="text-[#172B4D]">não efectua o pagamento</strong>, apenas o habilita.
              </p>
              <p className="mt-2 rounded-lg border border-[#E8EBEF] bg-[#F7F8FA] px-3 py-2 text-xs leading-5 text-[#5E6C84]">
                Este link é pessoal, válido por 7 dias e só pode ser usado uma vez. Não o partilhe com ninguém.
                {data.expiresAt ? <> Expira a {formatDatePT(data.expiresAt)}.</> : null}
              </p>

              <form className="mt-2 space-y-4" onSubmit={handleSubmit}>
                <WithdrawalKycFields form={form} onPatch={set} onFileError={setError} />

                {error && (
                  <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#B91C1C]">{error}</p>
                )}

                <div className="flex justify-end border-t border-[#F1F3F6] pt-4">
                  <PrimaryButton type="submit" disabled={submitting}>
                    {submitting ? 'A guardar...' : 'Guardar dados (sem pagar)'}
                  </PrimaryButton>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
