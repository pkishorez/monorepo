import type { ReactNode } from 'react';

export function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5 pt-14 [&_strong]:font-semibold [&_strong]:text-foreground">
      <h3 className="-mb-2 text-[1.375rem] leading-[1.3] font-semibold tracking-[-0.015em] text-balance text-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}
