import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((toast) => {
        const icon =
          toast.variant === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#C94C4C]" />
          ) : toast.variant === 'info' ? (
            <Info className="h-4 w-4 shrink-0 text-[#174C3C]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#174C3C]" />
          );

        return (
          <div
            key={toast.id}
            className="flex items-start gap-2.5 rounded-lg border border-[#E7EAE6] bg-white px-3.5 py-3 shadow-md"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-medium text-[#202522]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[12px] text-[#777F79]">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 text-[#777F79] hover:bg-[#F4F6F3] hover:text-[#202522]"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
