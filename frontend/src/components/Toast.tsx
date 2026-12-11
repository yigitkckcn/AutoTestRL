import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none select-none w-[calc(100%-2rem)] max-w-xs"
    >
      {toasts.map((toast) => {
        let accentColor = 'var(--accent)';
        let IconComponent = Info;
        const role = toast.type === 'error' ? 'alert' : 'status';

        if (toast.type === 'success') {
          accentColor = 'var(--sem-good)';
          IconComponent = CheckCircle2;
        } else if (toast.type === 'error') {
          accentColor = 'var(--sem-danger)';
          IconComponent = AlertCircle;
        } else if (toast.type === 'warning') {
          accentColor = 'var(--sem-warn)';
          IconComponent = AlertCircle;
        }

        return (
          <div
            key={toast.id}
            role={role}
            style={{
              borderLeftColor: accentColor,
              boxShadow: 'var(--shadow-floating)',
            }}
            className="modal-enter pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border border-[var(--border-subtle)] border-l-3 bg-[var(--bg-surface)] backdrop-blur-md"
          >
            <IconComponent
              className="h-4 w-4 shrink-0 mt-0.5"
              style={{ color: accentColor }}
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)]">{toast.title}</p>
              {toast.description && (
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Bildirimi kapat"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-md transition-colors duration-150 focus-ring"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
