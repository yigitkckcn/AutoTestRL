import React from 'react';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none select-none max-w-sm w-full">
      {toasts.map((toast) => {
        let borderColor = 'border-slate-800';
        let bgColor = 'bg-slate-900/95';
        let IconComponent = Info;
        let iconColor = 'text-sky-400';

        if (toast.type === 'success') {
          borderColor = 'border-emerald-500/40';
          bgColor = 'bg-slate-900/95';
          IconComponent = CheckCircle;
          iconColor = 'text-emerald-400';
        } else if (toast.type === 'error') {
          borderColor = 'border-rose-500/40';
          bgColor = 'bg-slate-900/95';
          IconComponent = AlertCircle;
          iconColor = 'text-rose-400';
        } else if (toast.type === 'warning') {
          borderColor = 'border-amber-500/40';
          bgColor = 'bg-slate-900/95';
          IconComponent = AlertCircle;
          iconColor = 'text-amber-400';
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border ${borderColor} ${bgColor} shadow-2xl backdrop-blur-md transition-all animate-in fade-in slide-in-from-bottom-2`}
          >
            <IconComponent className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-semibold text-slate-100">{toast.title}</h4>
              {toast.description && (
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="p-0.5 text-slate-500 hover:text-slate-300 rounded"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
