import type { ReactNode } from 'react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Card, Plugin } from '@kestack/connect-plugin/ui';
import { create, retry, type Request } from '../../../actions.ts';
import { ExplainerPlugin } from '../../../plugin.ts';

const client = Plugin.client(ExplainerPlugin);

const AGENTS = { claude: 'Claude Code', codex: 'Codex' } as const;

function Fact({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="text-body text-pretty wrap-anywhere">{children}</dd>
    </div>
  );
}

const lengthOf = ({ direction }: Request) =>
  direction === undefined
    ? 'As many lessons as the topic needs'
    : `${direction.count} ${direction.count === 1 ? 'lesson' : 'lessons'}, about ${direction.minutes} ${direction.minutes === 1 ? 'minute' : 'minutes'} each`;

export function NewSeriesCard({ input }: { readonly input: Request }) {
  const { direction } = input;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lede font-medium text-pretty wrap-anywhere">
        {input.topic}
      </p>
      <dl className="grid gap-3">
        <Fact label="Researched by">
          {AGENTS[input.agent]} · {input.model || 'its default model'}
        </Fact>
        <Fact label="Narrated by">
          {input.voice === 'gemini' ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              Gemini
              <Badge variant="outline">Paid, through OpenRouter</Badge>
            </span>
          ) : (
            'Kokoro, free on this Computer'
          )}
        </Fact>
        <Fact label="Length">{lengthOf(input)}</Fact>
        {direction?.goal ? <Fact label="For">{direction.goal}</Fact> : null}
        {direction?.style ? <Fact label="Style">{direction.style}</Fact> : null}
        {direction !== undefined && (
          <Fact label="Music">{direction.music ? 'On' : 'Off'}</Fact>
        )}
      </dl>
      <p className="text-caption text-pretty text-muted-foreground">
        Making a series takes a while and may spend paid inference.
      </p>
    </div>
  );
}

type Found = { readonly topic: string; readonly progress: string } | null;

export function RetryCard({ data }: { readonly data: Found }) {
  if (data === null)
    return (
      <p className="text-body text-muted-foreground">
        This Computer has no series with that id.
      </p>
    );
  return (
    <div className="flex flex-col gap-1">
      <p className="text-lede font-medium text-pretty wrap-anywhere">
        {data.topic}
      </p>
      <p className="text-caption text-pretty text-muted-foreground">
        Stopped: {data.progress}. It starts again from its first unfinished
        lesson.
      </p>
    </div>
  );
}

export const cards = [
  Card.for(create, { render: ({ input }) => <NewSeriesCard input={input} /> }),
  Card.for(retry, {
    load: ({ id }, { computer }) =>
      client.on(computer).explainer_status({ id }),
    render: ({ data }) => (
      <RetryCard
        data={
          data === null ? null : { topic: data.topic, progress: data.progress }
        }
      />
    ),
  }),
];
