import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { agoOf, dayOf, Header, Seal } from '../../../view/shared/index.ts';
import type { EnvelopeShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof EnvelopeShape>;

function Said({
  title,
  children,
}: {
  readonly title: string;
  readonly children: React.ReactNode;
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

function Content(self: BodyProps) {
  switch (self._tag) {
    case 'Opening':
      return (
        <div aria-busy className="flex flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      );
    case 'Sealed': {
      const { from, to, lastSeen, opensAt } = self.state;
      return (
        <section className="flex flex-col items-start gap-6">
          <Seal size="lg" />
          <Said title={`A letter for ${to}, from ${from}`}>
            <p>
              It’s sealed. {from} was here{' '}
              {agoOf(lastSeen, self.data.now.value)}, and it stays sealed while
              they keep coming back.
            </p>
            <p>
              If they don’t, it opens here on {dayOf(opensAt)}. Keep this link;
              there’s nothing to do until then.
            </p>
          </Said>
        </section>
      );
    }
    case 'Open': {
      const { from, to, body, writtenAt } = self.state;
      return (
        <article className="flex flex-col gap-8">
          <p className="text-caption text-muted-foreground">
            Written by {from} on {dayOf(writtenAt)}
          </p>
          <div className="flex flex-col gap-6 font-letter text-lede">
            <p>{to},</p>
            <p className="whitespace-pre-wrap">{body}</p>
            <p>{from}</p>
          </div>
        </article>
      );
    }
    case 'Missing':
      return (
        <Said title="There’s no letter at this link">
          <p>
            The person who wrote it may have taken it back, or part of the link
            went missing when it was copied. Check the link you were sent.
          </p>
        </Said>
      );
    case 'Unreachable':
      return (
        <Said title="This letter can’t be reached right now">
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
    <div className="flex flex-col gap-12 sm:gap-16">
      <Header />
      <Content {...self} />
    </div>
  );
}
