import { GitForkIcon, MessageCircleQuestionMarkIcon } from 'lucide-react';
import { HARNESS_NAMES } from '@kestack/connect-plugin-code/api';
import {
  Message,
  MessageActions,
  Writing,
} from '@kestack/web-platform/ui/blocks/chat';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import type { Item } from '../../../logic/shared/index.ts';
import { useDrawn } from '../drawn.ts';
import { Images } from './images.tsx';
import { Todos } from './work/step/kinds.tsx';
import { Work } from './work/work.tsx';

type Of<K extends Item['kind']> = Extract<Item, { readonly kind: K }>;

function Prompt({ item }: { readonly item: Of<'prompt'> }) {
  return (
    <Message from="user">
      {item.images.length > 0 && (
        <Images images={item.images} className="mb-2" />
      )}
      {item.steered && (
        <span className="mb-1 block text-caption text-muted-foreground">
          Steered while it ran
        </span>
      )}
      {item.text}
    </Message>
  );
}

function End({ item }: { readonly item: Of<'end'> }) {
  const { send, forks, forking, running } = useDrawn();
  return (
    <Message from="reply">
      {item.status === 'failed' && (
        <p
          role="alert"
          className="text-body text-pretty text-failed-foreground"
        >
          {item.error === null
            ? 'This turn stopped on an error.'
            : `This turn stopped: ${item.error}`}
        </p>
      )}
      {item.status === 'cancelled' && (
        <p className="text-caption text-muted-foreground">Stopped.</p>
      )}
      {item.status === 'completed' && (
        <MessageActions>
          {item.answer !== '' && (
            <CopyButton
              text={item.answer}
              label="Copy the answer"
              flush="start"
            />
          )}
          {forks && (
            <Button
              variant="quiet"
              size="xs"
              disabled={forking || running}
              onClick={() => send({ _tag: 'ForkAsked', at: item.id })}
            >
              <GitForkIcon aria-hidden />
              Fork from here
            </Button>
          )}
        </MessageActions>
      )}
    </Message>
  );
}

function Aside({ item }: { readonly item: Of<'aside'> }) {
  const { harness } = useDrawn();
  return (
    <Message from="reply">
      <Collapsible className="rounded-xl border border-border px-3 py-2">
        <CollapsibleTrigger className="w-full">
          <MessageCircleQuestionMarkIcon aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <span className="text-foreground">Aside · </span>
            {item.question}
          </span>
          <span className="shrink-0 text-caption max-sm:sr-only">
            {harness === null
              ? 'Not seen'
              : `${HARNESS_NAMES[harness]} never saw this`}
          </span>
        </CollapsibleTrigger>
        <CollapsiblePanel className="pt-2">
          {item.error === null ? (
            <Markdown className="wrap-anywhere">{item.answer}</Markdown>
          ) : (
            <p className="text-body text-failed-foreground">{item.error}</p>
          )}
        </CollapsiblePanel>
      </Collapsible>
    </Message>
  );
}

export function ItemView({ item }: { readonly item: Item }) {
  const { running } = useDrawn();
  switch (item.kind) {
    case 'prompt':
      return <Prompt item={item} />;
    case 'text':
      return (
        <Message from="reply">
          <Markdown className="wrap-anywhere" streaming={item.streaming}>
            {item.text}
          </Markdown>
          {item.streaming && running && <Writing label="Writing" />}
        </Message>
      );
    case 'work':
      return (
        <Message from="reply">
          <Work steps={item.steps} live={running && item.key === 'work:tail'} />
        </Message>
      );
    case 'plan':
      return (
        <Message from="reply">
          <div className="rounded-xl border border-border p-3">
            <Todos todos={item.todos} />
          </div>
        </Message>
      );
    case 'aside':
      return <Aside item={item} />;
    case 'end':
      return <End item={item} />;
    case 'notice':
      return (
        <p
          className={`text-center text-caption ${item.failed ? 'text-failed-foreground' : 'text-muted-foreground'}`}
        >
          {item.text}
        </p>
      );
  }
}
