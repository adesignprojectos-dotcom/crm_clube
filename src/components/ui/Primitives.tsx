import React, { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';

export function PageHeader({
  actions,
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  if (!actions) return null;
  return <div className="flex flex-wrap items-center justify-end gap-2.5">{actions}</div>;
}

export function PrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  ariaLabel,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#F96326] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E05218] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F96326] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  ariaLabel,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#172B4D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A6A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172B4D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  ariaLabel,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E8EBEF] bg-white px-3.5 py-2 text-sm font-medium text-[#252A34] transition-colors hover:bg-[#F7F8FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172B4D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 ${className}`}
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E8EBEF] bg-[#F7F8FA] px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-[#172B4D]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#5E6C84]">{description}</p>
      {actionLabel && onAction && (
        <div className="mt-5">
          <PrimaryButton onClick={onAction}>
            <Plus className="h-4 w-4" />
            {actionLabel}
          </PrimaryButton>
        </div>
      )}
    </div>
  );
}

export type SaveFeedbackStatus = 'saving' | 'saved' | 'error';

export function SaveFeedbackModal({
  status,
  error,
  onClose,
  subject = 'contacto',
  savedTitle,
  savedAutoCloseMs = 1800,
}: {
  status: SaveFeedbackStatus | null;
  error: string;
  onClose: () => void;
  subject?: string;
  savedTitle?: string;
  savedAutoCloseMs?: number;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (status !== 'saved') return;
    const timer = setTimeout(() => onCloseRef.current(), savedAutoCloseMs);
    return () => clearTimeout(timer);
  }, [status, savedAutoCloseMs]);

  if (!status) return null;
  const busy = status === 'saving';
  const saved = status === 'saved';
  const resolvedSavedTitle = savedTitle ?? `${subject.charAt(0).toUpperCase()}${subject.slice(1)} guardado`;

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title={busy ? `A guardar ${subject}` : saved ? resolvedSavedTitle : 'Não foi possível guardar'}
      subtitle={busy ? `Estamos a registar os dados do ${subject}.` : saved ? 'Os dados foram guardados com sucesso.' : 'O formulário continua aberto para poder tentar novamente.'}
    >
      <div className="flex min-w-[240px] flex-col items-center py-3 text-center" aria-live="polite" role="status">
        {busy ? (
          <div className="flex h-14 items-center gap-2" aria-label="A guardar">
            {[0, 1, 2].map((dot) => (
              <span
                key={dot}
                className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#F96326] motion-reduce:animate-none"
                style={{ animationDelay: `${dot * 140}ms` }}
              />
            ))}
          </div>
        ) : saved ? (
          <CheckCircle2 className="save-feedback-pop h-14 w-14 text-[#16A34A]" strokeWidth={1.8} />
        ) : (
          <AlertCircle className="h-14 w-14 text-[#DC2626]" strokeWidth={1.8} />
        )}
        {!busy && !saved && <p className="mt-3 max-w-xs text-sm text-[#991B1B]">{error}</p>}
        {!busy && !saved && (
          <div className="mt-5">
            <PrimaryButton onClick={onClose}>Voltar ao formulário</PrimaryButton>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const initialFocus = dialogRef.current?.querySelector<HTMLElement>(focusableSelector);
    (initialFocus ?? dialogRef.current)?.focus();

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(focusableSelector))
        .filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', handleKeydown);
    return () => {
      window.removeEventListener('keydown', handleKeydown);
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#172B4D]/40 p-0 sm:p-4 lg:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      ref={dialogRef}
    >
      <div
        className={`max-h-[88vh] w-full overflow-y-auto rounded-t-2xl border border-[#E8EBEF] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-xl sm:p-6 lg:max-h-[90vh] ${
          wide ? 'max-w-3xl' : 'max-w-xl'
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E8EBEF] pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#172B4D]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-[#5E6C84]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Fechar ${title}`}
            className="rounded-lg p-1.5 text-[#5E6C84] transition-colors hover:bg-[#F7F8FA] hover:text-[#252A34]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Pesquisar...',
  ariaLabel = 'Pesquisar',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}) {
  return (
    <div className="relative flex-1 min-w-[200px]">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5E6C84]" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full rounded-lg border border-[#E8EBEF] bg-white py-2 pl-9 pr-3 text-sm text-[#252A34] placeholder:text-[#8993A4] focus:border-[#172B4D] focus:outline-none"
      />
    </div>
  );
}

export function PaginationControls({
  page,
  totalPages,
  totalItems,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (next: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-[#E8EBEF] pt-4 text-xs text-[#5E6C84]">
      <span className="tabular-nums">
        Página {page} de {totalPages} · {totalItems} registos
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Página anterior"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E8EBEF] bg-white text-[#252A34] hover:bg-[#F7F8FA] disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Próxima página"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E8EBEF] bg-white text-[#252A34] hover:bg-[#F7F8FA] disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  required = false,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-[#172B4D]">
      {children}
      {required && <span className="ml-0.5 text-[#F96326]">*</span>}
    </label>
  );
}

export const inputClassName =
  'w-full rounded-lg border border-[#E8EBEF] bg-white px-3 py-2 text-sm text-[#252A34] placeholder:text-[#8993A4] focus:border-[#172B4D] focus:outline-none';
