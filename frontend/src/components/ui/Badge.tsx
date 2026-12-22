import React from 'react';

export type BadgeTone = 'green' | 'amber' | 'red' | 'neutral';

const TONE_STYLES: Record<BadgeTone, string> = {
  green: 'bg-[#EAF3ED] text-[#174C3C] border-[#CFE2D5]',
  amber: 'bg-[#FDF6E9] text-[#9C6A15] border-[#F3DFB8]',
  red: 'bg-[#FBEFEF] text-[#A23333] border-[#F1CECE]',
  neutral: 'bg-[#F4F6F3] text-[#5B635D] border-[#DFE3DD]',
};

const DOT_STYLES: Record<BadgeTone, string> = {
  green: 'bg-[#174C3C]',
  amber: 'bg-[#D99A32]',
  red: 'bg-[#C94C4C]',
  neutral: 'bg-[#777F79]',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  children,
  className = '',
}: {
  tone?: BadgeTone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11.5px] font-medium leading-4 whitespace-nowrap ${TONE_STYLES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[tone]}`} />}
      {children}
    </span>
  );
}

export function statusToTone(status: string): BadgeTone {
  switch (status) {
    case 'Paid':
    case 'confirmed':
    case 'active':
    case 'Vacant':
      return 'green';
    case 'Partially Paid':
    case 'Pending':
    case 'pending_verification':
    case 'Partially Occupied':
    case 'Maintenance':
      return 'amber';
    case 'Overdue':
    case 'failed':
      return 'red';
    default:
      return 'neutral';
  }
}
