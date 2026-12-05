import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Info, X, XCircle } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContextValue {
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6500);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((toast) => {
          const styles = {
            success: {
              wrapper: 'bg-white border-emerald-200 text-slate-900 shadow-lg shadow-slate-900/5',
              icon: <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />,
            },
            warning: {
              wrapper: 'bg-white border-amber-200 text-slate-900 shadow-lg shadow-slate-900/5',
              icon: <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />,
            },
            error: {
              wrapper: 'bg-white border-red-200 text-slate-900 shadow-lg shadow-slate-900/5',
              icon: <XCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />,
            },
            info: {
              wrapper: 'bg-white border-slate-200 text-slate-900 shadow-lg shadow-slate-900/5',
              icon: <Info className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />,
            },
          }[toast.variant];

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 transition-all duration-150 ${styles.wrapper}`}
            >
              {styles.icon}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{toast.description}</p>
                )}
                {toast.actionLabel && toast.actionHref && (
                  <a
                    href={toast.actionHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 underline underline-offset-2"
                  >
                    {toast.actionLabel}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
