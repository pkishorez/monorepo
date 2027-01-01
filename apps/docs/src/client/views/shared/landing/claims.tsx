import { soft } from '../colours/index.ts';
import type { Claim, Extra } from './pitch.ts';
import { Rise } from './rise.tsx';

export function Claims({ claims }: { readonly claims: readonly Claim[] }) {
  return claims.map(({ title, says, colour, Scene }, i) => (
    <section
      key={title}
      className={`grid items-center gap-8 @3xl/page:gap-14 ${i % 2 === 0 ? '@3xl/page:grid-cols-[4fr_5fr]' : '@3xl/page:grid-cols-[5fr_4fr]'}`}
    >
      <Rise className={i % 2 === 0 ? '' : '@3xl/page:order-last'}>
        <h3 className="text-screen text-balance @2xl/page:text-title">
          {title}
        </h3>
        <p className="max-w-md pt-4 text-lede text-pretty text-muted-foreground">
          {says}
        </p>
      </Rise>
      <Rise after={0.1}>
        <div
          aria-hidden
          className="grid h-88 place-items-center rounded-sheet px-4 @2xl/page:h-100 @2xl/page:px-8"
          style={{ background: soft(colour) }}
        >
          <Scene />
        </div>
      </Rise>
    </section>
  ));
}

export function Extras({ extras }: { readonly extras: readonly Extra[] }) {
  return (
    <section className="flex flex-col gap-8">
      <Rise>
        <h3 className="text-screen">And the rest comes with it</h3>
      </Rise>
      <ul className="grid gap-x-10 gap-y-8 @2xl/page:grid-cols-2">
        {extras.map(({ title, says, Icon }, i) => (
          <li key={title}>
            <Rise after={(i % 2) * 0.08} className="flex gap-4">
              <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
              <div>
                <h4 className="text-body font-semibold">{title}</h4>
                <p className="pt-1 text-body text-pretty text-muted-foreground">
                  {says}
                </p>
              </div>
            </Rise>
          </li>
        ))}
      </ul>
    </section>
  );
}
