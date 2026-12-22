import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageSquare } from 'lucide-react';
import { pendingRentApi } from '../../api/endpoints';
import { extractErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import type { PendingRentItem } from '../../types';
import {
  buildWhatsAppUrl,
  formatDate,
  formatDateTimeRelative,
  formatINR,
  formatPhoneIN,
} from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function WhatsAppReminderModal({
  item,
  onClose,
  onSent,
}: {
  item: PendingRentItem | null;
  onClose: () => void;
  onSent: () => void;
}) {
  const { showToast } = useToast();
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (item) {
      setMessage(item.suggested_message);
      setCopied(false);
    }
  }, [item]);

  if (!item) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      showToast('Reminder text copied to clipboard');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Unable to access clipboard', { variant: 'error' });
    }
  };

  const handleSendWhatsApp = async (openLink: boolean) => {
    if (!message.trim()) return;
    setSending(true);
    try {
      await pendingRentApi.logReminder({
        tenant_id: item.tenant_id,
        billing_month: item.billing_month,
        message_text: message.trim(),
      });
      if (openLink) {
        window.open(buildWhatsAppUrl(item.phone, message.trim()), '_blank', 'noopener,noreferrer');
      }
      showToast('WhatsApp reminder logged', {
        description: `Reminder recorded for ${item.tenant_name} (${item.month_label}).`,
      });
      onSent();
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to log reminder'), { variant: 'error' });
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Review WhatsApp Reminder"
      subtitle="Review and customize the message before opening WhatsApp."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E7EAE6] bg-[#F8F9F6] px-3.5 py-2.5 text-[12.5px]">
          <div>
            <div className="font-semibold text-[#202522]">
              {item.tenant_name} · Room {item.room_number}
            </div>
            <div className="text-[#777F79] tabular-nums">
              {formatPhoneIN(item.phone)} · Due {formatDate(item.due_date)}
            </div>
          </div>
          <div className="text-right">
            <div className="font-semibold text-[#202522] tabular-nums">
              {formatINR(item.outstanding_balance)}
            </div>
            <Badge tone={item.overdue_days > 0 ? 'red' : 'amber'}>
              {item.overdue_days > 0 ? `${item.overdue_days}d overdue` : item.status}
            </Badge>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[12.5px] font-medium text-[#202522]">
              Message Preview
            </label>
            <span className="text-[11.5px] text-[#777F79]">
              Last reminded: {formatDateTimeRelative(item.last_reminded_at)}
            </span>
          </div>
          <textarea
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-md border border-[#DCE0DA] bg-white p-3 text-[13px] text-[#202522] leading-relaxed focus:border-[#174C3C] focus:outline-none focus:ring-2 focus:ring-[#174C3C]/15"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7EAE6] pt-4">
          <Button
            variant="secondary"
            size="sm"
            icon={copied ? <Check className="h-3.5 w-3.5 text-[#174C3C]" /> : <Copy className="h-3.5 w-3.5" />}
            onClick={handleCopy}
          >
            {copied ? 'Copied' : 'Copy Text'}
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<MessageSquare className="h-3.5 w-3.5" />}
              onClick={() => handleSendWhatsApp(false)}
              loading={sending}
            >
              Mark Sent
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() => handleSendWhatsApp(true)}
              loading={sending}
            >
              Open WhatsApp
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
