import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { dayOf, momentOf, Paper, Seal } from '../../../view/shared/index.ts';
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
        <div className="flex flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      );
    case 'Sealed': {
      const { from, to, opensAt } = self.state;
      return (
        <section className="flex flex-col items-start gap-8">
          <Seal size="lg" />
          <Said title={`A letter for ${to}, from ${from}`}>
            <p>
              {from} sealed it until{' '}
              <time
                dateTime={new Date(opensAt).toISOString()}
                className="text-foreground"
              >
                {momentOf(opensAt)}
              </time>
              . It opens here then.
            </p>
            <p>Keep this link; there’s nothing to do until that day.</p>
          </Said>
        </section>
      );
    }
    case 'Open': {
      const { from, to, body, writtenAt } = self.state;
      return (
        <article className="flex flex-col gap-10">
          <p className="text-caption text-muted-foreground">
            From {from}, written on {dayOf(writtenAt)}
          </p>
          <div className="flex max-w-prose flex-col gap-6 font-letter text-lede text-pretty">
            <p>{to},</p>
            <Markdown breaks className="font-letter text-lede">
              {body}
            </Markdown>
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
    <Paper busy={self._tag === 'Opening'}>
      <Content {...self} />
    </Paper>
  );
}
