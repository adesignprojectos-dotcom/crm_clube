import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BarChart3,
  Database,
  Eye,
  EyeOff,
  FileSignature,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { useCRM } from '../../app/providers/CRMProvider';
import { consumeAuthCallbackError } from '../../lib/supabase';

type AuthView = 'login' | 'register' | 'forgot';

const inputClass =
  'mt-1.5 w-full rounded-lg border border-[#D8DEE8] bg-white px-3 py-2.5 pl-9 text-sm text-[#252A34] outline-none transition placeholder:text-[#A6B0C0] focus:border-[#4263A5] focus:ring-2 focus:ring-[#4263A5]/15';

function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  minLength,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  minLength?: number;
  required?: boolean;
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
          minLength={minLength}
          required={required}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} pr-10`}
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

export function AuthGate() {
  const { loginWithEmail, signUpWithEmail, requestPasswordReset, enterDemoMode } = useCRM();
  const [view, setView] = useState<AuthView>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(() => {
    const callbackError = consumeAuthCallbackError();
    return callbackError ? { type: 'error', text: callbackError } : null;
  });
  const [submitting, setSubmitting] = useState(false);

  const switchView = (next: AuthView) => {
    setView(next);
    setMessage(null);
    setConfirmPassword('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(null);

    if (view === 'register' && password !== confirmPassword) {
      setMessage({ type: 'error', text: 'As senhas não coincidem.' });
      return;
    }

    setSubmitting(true);
    try {
      if (view === 'register') {
        const signedIn = await signUpWithEmail(email.trim(), password);
        setMessage({
          type: signedIn ? 'success' : 'info',
          text: signedIn
            ? 'Conta criada com sucesso.'
            : 'Conta criada. Verifique o seu email para confirmar o endereço e depois inicie sessão.',
        });
        if (signedIn) {
          setPassword('');
          setConfirmPassword('');
        }
      } else if (view === 'forgot') {
        await requestPasswordReset(email.trim());
        setMessage({
          type: 'success',
          text: 'Se existir uma conta com este email, enviámos um link de redefinição. Verifique a sua caixa de entrada.',
        });
      } else {
        await loginWithEmail(email.trim(), password);
      }
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Não foi possível autenticar. Tente novamente.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const features = [
    { icon: Target, title: 'Pontuação de leads', text: 'Priorização automática por potencial comercial.' },
    { icon: BarChart3, title: 'Pipeline & previsões', text: 'Funil de vendas com probabilidade e forecast.' },
    { icon: FileSignature, title: 'Propostas & vendas', text: 'Documentos comerciais e controlo financeiro.' },
    { icon: Users, title: 'Equipa com permissões', text: 'Perfis e acesso por módulo, verificados no servidor.' },
  ];

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#252A34]">
      {/* Painel de marca */}
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-[#172B4D] p-10 text-white lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              'radial-gradient(600px 400px at 85% 10%, rgba(249,99,38,0.45), transparent 60%), radial-gradient(500px 400px at 10% 90%, rgba(66,99,165,0.5), transparent 60%)',
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold backdrop-blur">SCI</div>
          <span className="text-base font-bold tracking-tight">CRM Comercial Inteligente</span>
        </div>

        <div className="relative space-y-6">
          <p className="text-xs font-semibold tracking-widest text-[#F96326]">INTELIGÊNCIA COMERCIAL</p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
            Organize o mercado e feche negócios com estratégia.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-white/70">
            O SCI transforma registos comerciais em decisões práticas: pontuação de leads, gestão de
            oportunidades, scripts, propostas e controlo financeiro de vendas.
          </p>
          <ul className="grid gap-4 pt-2 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                <Icon className="mb-2 h-5 w-5 text-[#F96326]" />
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-white/60">{text}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-white/50">
          <ShieldCheck className="h-4 w-4" />
          Autenticação gerida pelo Supabase Auth · Dados isolados por workspace
        </div>
      </aside>

      {/* Formulário */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          {/* Marca mobile */}
          <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172B4D] text-xs font-bold text-white">SCI</div>
            <span className="text-base font-bold tracking-tight text-[#172B4D]">CRM Comercial Inteligente</span>
          </div>

          <section className="rounded-2xl border border-[#E8EBEF] bg-white p-6 shadow-[0_8px_30px_rgba(23,43,77,0.06)] sm:p-8" aria-labelledby="auth-title">
            {/* Tabs */}
            {view !== 'forgot' && (
              <div className="mb-6 grid grid-cols-2 rounded-lg bg-[#F1F4F8] p-1" role="tablist">
                {(['login', 'register'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={view === tab}
                    onClick={() => switchView(tab)}
                    className={`rounded-md px-3 py-2 text-sm font-semibold transition ${
                      view === tab ? 'bg-white text-[#172B4D] shadow-sm' : 'text-[#6B778C] hover:text-[#344563]'
                    }`}
                  >
                    {tab === 'login' ? 'Entrar' : 'Criar conta'}
                  </button>
                ))}
              </div>
            )}

            <h2 id="auth-title" className="text-xl font-bold text-[#172B4D]">
              {view === 'login' && 'Bem-vindo de volta'}
              {view === 'register' && 'Crie a sua conta'}
              {view === 'forgot' && 'Recuperar senha'}
            </h2>
            <p className="mt-1 text-sm text-[#5E6C84]">
              {view === 'login' && 'Inicie sessão para aceder ao seu workspace.'}
              {view === 'register' && 'Registe-se para começar a gerir o seu comercial.'}
              {view === 'forgot' && 'Indique o seu email e enviaremos um link de redefinição.'}
            </p>

            <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
              <label className="block text-sm font-medium text-[#344563]" htmlFor="auth-email">
                Email
                <span className="relative mt-1.5 block">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A6B0C0]" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    placeholder="voce@empresa.com"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className={inputClass}
                  />
                </span>
              </label>

              {view !== 'forgot' && (
                <PasswordInput
                  id="auth-password"
                  label="Senha"
                  value={password}
                  onChange={setPassword}
                  autoComplete={view === 'register' ? 'new-password' : 'current-password'}
                  minLength={8}
                  required
                />
              )}

              {view === 'register' && (
                <PasswordInput
                  id="auth-confirm"
                  label="Confirmar senha"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              )}

              {view === 'login' && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => switchView('forgot')}
                    className="text-sm font-medium text-[#4263A5] hover:underline"
                  >
                    Esqueceu-se da senha?
                  </button>
                </div>
              )}

              {message && (
                <p
                  role="status"
                  className={`rounded-lg border px-3 py-2.5 text-sm ${
                    message.type === 'error'
                      ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                      : message.type === 'success'
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                        : 'border-[#E8EBEF] bg-[#F7F8FA] text-[#344563]'
                  }`}
                >
                  {message.text}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#172B4D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#223D68] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  'A processar…'
                ) : view === 'login' ? (
                  'Entrar'
                ) : view === 'register' ? (
                  'Criar conta'
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" /> Enviar link de recuperação
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 space-y-2 text-center text-sm">
              {view === 'forgot' ? (
                <button type="button" onClick={() => switchView('login')} className="font-medium text-[#4263A5] hover:underline">
                  ← Voltar ao início de sessão
                </button>
              ) : (
                <p className="text-[#5E6C84]">
                  {view === 'login' ? 'Ainda não tem conta? ' : 'Já tem conta? '}
                  <button
                    type="button"
                    onClick={() => switchView(view === 'login' ? 'register' : 'login')}
                    className="font-semibold text-[#4263A5] hover:underline"
                  >
                    {view === 'login' ? 'Criar conta' : 'Entrar'}
                  </button>
                </p>
              )}
              <button
                type="button"
                onClick={enterDemoMode}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B778C] hover:text-[#172B4D]"
              >
                Explorar demonstração <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          <div className="mt-6 flex items-start justify-center gap-2 px-4 text-center text-xs leading-relaxed text-[#6B778C]">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#172B4D]" />
            <span>Os dados comerciais ficam isolados por workspace e as permissões são verificadas pelo servidor.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
