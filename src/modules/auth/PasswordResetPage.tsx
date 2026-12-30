import { useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block text-sm font-medium text-[#344563]" htmlFor={id}>
      {label}
      <span className="relative mt-1.5 block">
        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6B0C0]" />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          minLength={8}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="mt-0 w-full rounded-lg border border-[#D8DEE8] bg-white py-2.5 pl-9 pr-10 text-sm text-[#252A34] outline-none transition placeholder:text-[#A6B0C0] focus:border-[#4263A5] focus:ring-2 focus:ring-[#4263A5]/15"
        />
        <button
          type="button"
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#A6B0C0] hover:text-[#344563]"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}

export function PasswordResetPage() {
  const { resetPassword, finishPasswordReset, exitSession, user } = useCRM();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);
    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: 'As senhas não coincidem.' });
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(password);
      setDone(true);
      await finishPasswordReset();
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Não foi possível redefinir a senha. O link pode ter expirado.',
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] px-4 text-[#252A34]">
      <section
        className="w-full max-w-md rounded-2xl border border-[#E8EBEF] bg-white p-6 shadow-[0_8px_30px_rgba(23,43,77,0.06)] sm:p-8"
        aria-labelledby="reset-title"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#172B4D] text-sm font-bold text-white">SCI</div>
          <span className="text-base font-bold tracking-tight text-[#172B4D]">CRM Comercial Inteligente</span>
        </div>

        {done ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 id="reset-title" className="text-xl font-bold text-[#172B4D]">Senha redefinida</h2>
            <p className="text-sm text-[#5E6C84]">A sua senha foi actualizada com sucesso. A entrar no workspace…</p>
          </div>
        ) : (
          <>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1F4F8]">
              <KeyRound className="h-5 w-5 text-[#F96326]" />
            </div>
            <h2 id="reset-title" className="mt-4 text-xl font-bold text-[#172B4D]">Defina a sua nova senha</h2>
            <p className="mt-1 text-sm text-[#5E6C84]">
              {user?.email ? `A redefinir a senha de ${user.email}.` : 'Escolha uma nova senha para a sua conta.'}
            </p>

            <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
              <PasswordField id="new-password" label="Nova senha" value={password} onChange={setPassword} autoComplete="new-password" />
              <PasswordField
                id="confirm-password"
                label="Confirmar nova senha"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
              />
              <p className="text-xs text-[#6B778C]">Mínimo de 8 caracteres.</p>

              {message && (
                <p role="status" className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2.5 text-sm text-[#991B1B]">
                  {message.text}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#172B4D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#223D68] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? 'A redefinir…' : 'Redefinir senha'}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between text-sm">
              <button type="button" onClick={() => void exitSession()} className="font-medium text-[#4263A5] hover:underline">
                Cancelar
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#6B778C]">
                <ShieldCheck className="h-3.5 w-3.5" /> Ligação segura
              </span>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
