import type { ReactNode } from 'react';
import { soft, type Colour } from '../colours/index.ts';
import { Rise } from './rise.tsx';

export function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5 text-lede text-pretty text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
      <h3 className="pb-1 text-screen text-balance text-foreground @2xl/page:text-title">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function Figure({
  colour,
  says,
  children,
}: {
  readonly colour: Colour;
  readonly says: string;
  readonly children: ReactNode;
}) {
  return (
    <Rise className="py-4">
      <figure className="flex flex-col gap-3">
        <div
          aria-hidden
          className="grid place-items-center rounded-sheet px-4 py-10 text-foreground @2xl/page:px-8 @2xl/page:py-14"
          style={{ background: soft(colour) }}
        >
          {children}
        </div>
        <figcaption className="text-center text-label font-normal text-balance text-muted-foreground">
          {says}
        </figcaption>
      </figure>
    </Rise>
  );
}
