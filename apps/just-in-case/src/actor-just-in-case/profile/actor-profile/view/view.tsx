import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { dayOf, Paper, Seal } from '../../../view/shared/index.ts';
import {
  openedOf,
  sealedOf,
  type ProfileShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ProfileShape>;

type ShownProps = Extract<BodyProps, { readonly _tag: 'Shown' }>;

function Said({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="font-letter text-title text-balance">{title}</h1>
      <div className="flex max-w-prose flex-col gap-3 text-body text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

function When({ at }: { readonly at: number }) {
  return <time dateTime={new Date(at).toISOString()}>{dayOf(at)}</time>;
}

function Letters(self: ShownProps) {
  const { name, handle } = self.state.profile;
  const opened = openedOf(self);
  const sealed = sealedOf(self);
  return (
    <div className="flex flex-col gap-16">
      <header className="flex flex-col gap-2">
        <p className="text-caption text-muted-foreground">@{handle}</p>
        <h1 className="font-letter text-title text-balance">
          Letters from {name}
        </h1>
      </header>
      {opened.map((letter) => (
        <article key={letter.id} className="flex flex-col gap-5">
          <header className="flex flex-col gap-1">
            <h2 className="font-letter text-lede">To {letter.to}</h2>
            <p className="text-caption text-muted-foreground">
              Opened <When at={letter.opensAt} />
            </p>
          </header>
          <Markdown
            breaks
            className="max-w-prose font-letter text-lede text-pretty"
          >
            {letter.body}
          </Markdown>
        </article>
      ))}
      {sealed.length > 0 && (
        <section aria-labelledby="sealed" className="flex flex-col gap-4">
          <h2 id="sealed" className="text-label text-muted-foreground">
            Still sealed
          </h2>
          <ul className="flex flex-col">
            {sealed.map((letter) => (
              <li
                key={letter.id}
                className="flex items-center gap-3 border-t-(length:--hairline) border-border py-3"
              >
                <Seal />
                <span className="min-w-0 flex-1 truncate font-letter">
                  To {letter.to}
                </span>
                <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                  Opens on <When at={letter.opensAt} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Content(self: BodyProps) {
  switch (self._tag) {
    case 'Loading':
      return (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-2/3" />
        </div>
      );
    case 'Shown':
      return <Letters {...self} />;
    case 'Missing':
      return (
        <Said title="No one goes by that name here">
          <p>
            There’s no public page at @{self.model.handle}. Check the address
            you were sent.
          </p>
        </Said>
      );
    case 'Unreachable':
      return (
        <Said title="This page can’t be reached right now">
          <p>{self.state.reason}</p>
          <div>
            <Button
              variant="secondary"
              onClick={() => self.send({ _tag: 'RetryChosen' })}
            >
              Try again
            </Button>
          </div>
        </Said>
      );
  }
}

export function Body(self: BodyProps) {
  return (
    <Paper busy={self._tag === 'Loading'}>
      <Content {...self} />
    </Paper>
  );
}
