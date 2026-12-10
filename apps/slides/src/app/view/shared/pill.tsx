import type { ReactNode } from 'react';

export function Pill({
  tone = 'neutral',
  children,
}: {
  readonly tone?: 'neutral' | 'live' | 'spot' | 'ok';
  readonly children: ReactNode;
}) {
  const tones = {
    neutral:
      'bg-raised text-ink-soft shadow-[inset_0_0_0_1px_var(--color-line)]',
    live: 'bg-[oklch(0.67_0.2_25/0.16)] text-[oklch(0.82_0.11_25)] shadow-[inset_0_0_0_1px_oklch(0.67_0.2_25/0.35)]',
    spot: 'bg-[oklch(0.83_0.145_78/0.14)] text-spot shadow-[inset_0_0_0_1px_oklch(0.83_0.145_78/0.3)]',
    ok: 'bg-[oklch(0.78_0.15_155/0.12)] text-ok shadow-[inset_0_0_0_1px_oklch(0.78_0.15_155/0.3)]',
  };
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium whitespace-nowrap ${tones[tone]}`}
    >
      {tone === 'live' && (
        <span className="size-1.5 animate-pulse rounded-full bg-live" />
      )}
      {children}
    </span>
  );
}

export function Kbd({ children }: { readonly children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] bg-raised px-1 font-sans text-[11px] font-medium text-ink-soft shadow-[inset_0_0_0_1px_var(--color-line-strong),0_1px_0_var(--color-line-strong)]">
      {children}
    </kbd>
  );
}
