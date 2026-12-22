import React from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#DCE0DA] bg-white px-6 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#E7EAE6] bg-[#F8F9F6] text-[#777F79]">
        {icon}
      </div>
      <h3 className="mt-3 text-[14.5px] font-semibold text-[#202522]">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-[#777F79]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
