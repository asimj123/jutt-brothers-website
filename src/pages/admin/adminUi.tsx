import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, X, Loader2 } from 'lucide-react';

/* ------------------------------------------------------------------ Toasts */
type Toast = { id: number; message: string; type: 'success' | 'error' };
interface AdminUiValue {
  notify: (message: string, type?: 'success' | 'error') => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}
interface ConfirmOptions {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}

const AdminUiContext = createContext<AdminUiValue | null>(null);

export function AdminUiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const nextId = useRef(1);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, message, type }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'error' ? 6500 : 3500);
  }, []);

  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })),
    []
  );

  const close = (value: boolean) => {
    dialog?.resolve(value);
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <AdminUiContext.Provider value={{ notify, confirm }}>
      {children}

      <div className="fixed z-[90] bottom-4 right-4 left-4 sm:left-auto flex flex-col gap-2 items-stretch sm:items-end pointer-events-none no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto sm:max-w-sm px-4 py-3 rounded-lg shadow-xl text-sm flex items-start gap-2 animate-fadeIn ${
              t.type === 'success' ? 'bg-[#17263D] text-white' : 'bg-red-700 text-white'
            }`}
          >
            {t.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#B99A63]" />
            ) : (
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {dialog && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 no-print" role="alertdialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50" onClick={() => close(false)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-fadeIn">
            <div className="flex items-start gap-3">
              {dialog.danger && (
                <span className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                </span>
              )}
              <div className="min-w-0">
                <h3 className="font-serif text-xl font-bold text-[#17263D]">{dialog.title}</h3>
                <div className="text-sm text-[#5F584D] mt-1.5">{dialog.message}</div>
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button onClick={() => close(false)} className={btn.secondary}>
                Cancel
              </button>
              <button autoFocus onClick={() => close(true)} className={dialog.danger ? btn.danger : btn.primary}>
                {dialog.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminUiContext.Provider>
  );
}

export function useAdminUi() {
  const ctx = useContext(AdminUiContext);
  if (!ctx) throw new Error('useAdminUi must be used inside AdminUiProvider');
  return ctx;
}

/* ------------------------------------------------------------------ Styles */
export const btn = {
  primary:
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#17263D] text-white text-sm font-semibold hover:bg-[#223755] disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
  gold:
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#B99A63] text-[#17263D] text-sm font-bold hover:bg-[#C9AD76] disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
  secondary:
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-[#DDD5CA] bg-white text-[#17263D] text-sm font-semibold hover:bg-[#F8F5EF] disabled:opacity-50 transition-colors',
  danger:
    'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors',
  icon: 'inline-flex items-center justify-center w-9 h-9 rounded-md text-[#5F584D] hover:bg-[#F1ECE3] hover:text-[#17263D] disabled:opacity-40 transition-colors',
};

export const inputCls =
  'w-full rounded-md border border-[#DDD5CA] bg-white px-3 py-2.5 text-sm text-[#17263D] placeholder-[#A0988A] focus:outline-none focus:border-[#B99A63] focus:ring-2 focus:ring-[#B99A63]/20 disabled:bg-[#F8F5EF]';

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-semibold text-[#17263D] mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-[#8A8275] mt-1">{hint}</span>}
    </label>
  );
}

export function Card({ title, description, actions, children, className = '' }: {
  title?: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white rounded-xl border border-[#EEE9DF] shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="px-4 sm:px-5 py-4 border-b border-[#EEE9DF] flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="font-serif text-lg font-bold text-[#17263D]">{title}</h2>}
            {description && <p className="text-xs text-[#736B5E] mt-0.5">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5 sm:mb-6">
      <div className="min-w-0">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#17263D]">{title}</h1>
        {description && <p className="text-sm text-[#736B5E] mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Dialog that is a centered card on desktop and full-screen on phones. */
export function Modal({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/50 hidden sm:block" onClick={onClose} />
      <div
        className={`relative bg-[#FBF9F5] w-full h-full sm:h-auto sm:max-h-[92vh] sm:rounded-xl shadow-2xl flex flex-col ${
          wide ? 'sm:max-w-5xl' : 'sm:max-w-2xl'
        }`}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#EEE9DF] bg-white sm:rounded-t-xl shrink-0">
          <h2 className="font-serif text-xl font-bold text-[#17263D] truncate">{title}</h2>
          <button onClick={onClose} className={btn.icon} aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">{children}</div>
        {footer && (
          <div className="px-4 sm:px-6 py-3 border-t border-[#EEE9DF] bg-white sm:rounded-b-xl shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Spinner({ className = 'w-4 h-4' }: { className?: string }) {
  return <Loader2 className={`${className} animate-spin`} />;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 text-sm text-[#17263D]"
    >
      <span className={`relative w-10 h-6 rounded-full transition-colors ${checked ? 'bg-[#B99A63]' : 'bg-[#DDD5CA]'}`}>
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function StarInput({ value, onChange, size = 'w-6 h-6' }: { value: number; onChange: (v: number) => void; size?: string }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={Math.round(value) === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className="text-[#B99A63] hover:scale-110 transition-transform"
        >
          <svg viewBox="0 0 24 24" className={size} fill={n <= Math.round(value) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.5}>
            <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

export const formatDateTime = (iso: string) => {
  const d = new Date(iso.includes('T') || iso.endsWith('Z') ? iso : iso.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-PK', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const toDate = (iso: string) => new Date(iso.includes('T') || iso.endsWith('Z') ? iso : iso.replace(' ', 'T') + 'Z');
