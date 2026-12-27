import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { ToastMessage } from '../types/site';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 w-full max-w-sm pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const iconMap = {
          info: <Info className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />,
          success: <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />,
          warning: <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />,
          critical: <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />,
        }[t.severity];

        const borderColor = {
          info: 'border-sky-200',
          success: 'border-emerald-200',
          warning: 'border-amber-200',
          critical: 'border-rose-200',
        }[t.severity];

        return (
          <div
            key={t.id}
            className={`pointer-events-auto bg-white border ${borderColor} rounded-lg shadow-md p-3.5 animate-fade-slide`}
          >
            <div className="flex items-start gap-2.5">
              {iconMap}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900">{t.title}</p>
                <p className="text-xs text-slate-600 mt-0.5 leading-snug">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
