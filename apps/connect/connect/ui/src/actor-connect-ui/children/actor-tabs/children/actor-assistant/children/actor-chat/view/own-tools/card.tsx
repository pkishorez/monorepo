import type { ReactNode } from 'react';

export function Card({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-col gap-4 rounded-card bg-card p-4 ring-(length:--hairline) ring-border"
    >
      {children}
    </div>
  );
}
