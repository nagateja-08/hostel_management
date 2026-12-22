import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
            tone === 'danger'
              ? 'border-[#F1CECE] bg-[#FBEFEF] text-[#C94C4C]'
              : 'border-[#CFE2D5] bg-[#EAF3ED] text-[#174C3C]'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
        </div>
        <p className="text-[13.5px] text-[#4C544E] leading-relaxed">{description}</p>
      </div>
      <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[#E7EAE6] pt-4">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          variant={tone === 'danger' ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
