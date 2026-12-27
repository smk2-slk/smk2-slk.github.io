import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  detailItems?: Array<{ label: string; value: string }>;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'success' | 'danger' | 'warning';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  detailItems,
  confirmLabel,
  cancelLabel = 'Batal',
  tone = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  const toneStyles = {
    primary: {
      iconBg: 'bg-sky-50 text-sky-700',
      button: 'bg-[#0B1426] hover:bg-[#172540] text-white',
      icon: Info,
    },
    success: {
      iconBg: 'bg-emerald-50 text-emerald-700',
      button: 'bg-emerald-700 hover:bg-emerald-800 text-white',
      icon: CheckCircle2,
    },
    danger: {
      iconBg: 'bg-rose-50 text-rose-700',
      button: 'bg-rose-700 hover:bg-rose-800 text-white',
      icon: AlertTriangle,
    },
    warning: {
      iconBg: 'bg-amber-50 text-amber-700',
      button: 'bg-amber-700 hover:bg-amber-800 text-white',
      icon: AlertTriangle,
    },
  }[tone];

  const Icon = toneStyles.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-lg animate-fade-slide">
        <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-lg shrink-0 ${toneStyles.iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h3 id="confirm-modal-title" className="text-base font-semibold text-slate-900">
                {title}
              </h3>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {detailItems && detailItems.length > 0 && (
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-100 space-y-2">
            {detailItems.map((item) => (
              <div key={item.label} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-slate-500 shrink-0">{item.label}</span>
                <span className="font-mono text-slate-800 text-right break-all">{item.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 px-5 py-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E2E8F0] rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${toneStyles.button}`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
