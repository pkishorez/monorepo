import { useCallback, useRef, useState } from 'react';
import {
  BotOffIcon,
  CircleAlertIcon,
  CloudOffIcon,
  InfoIcon,
  MessagesSquareIcon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Activity,
  Composer,
  ComposerTextarea,
  Message,
  Transcript,
} from '@kestack/web-platform/ui/blocks/chat';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Launcher } from '@kestack/web-platform/ui/components/launcher';
import type { Fields } from '@kestack/connect-plugin-contract';
import {
  type AnyCard,
  SCREEN_EDGES,
  useImmersive,
} from '../../../../shared/index.js';
import {
  agentsAwayOf,
  cardLoadOf,
  type ChatShape,
  choicesOf,
  type Line,
  linesOf,
  pinnedOf,
  reasonOf,
  runningOf,
} from '../logic/shared/index.js';
import { Header } from './header.js';
import { Held } from './held.js';

type BodyProps = ViewPropsOf<typeof ChatShape> & {
  readonly cards: ReadonlyMap<string, AnyCard>;
  readonly inputOf: (action: string) => Fields | undefined;
};

const keyOf = (line: Line) => line.key;

function Ready({ title }: { readonly title: string }) {
  return (
    <Empty className="h-full">
      <EmptyIcon>
        <MessagesSquareIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Ask about {title}</EmptyTitle>
      <EmptyDescription>
        It can use {title}’s actions for you, and asks first before it changes
        anything.
      </EmptyDescription>
    </Empty>
  );
}

function NoAgent({
  away,
  settings,
  onSettings,
}: {
  readonly away: string | null;
  readonly settings: boolean;
  readonly onSettings: () => void;
}) {
  if (away !== null)
    return (
      <Empty className="h-full">
        <EmptyIcon>
          <CloudOffIcon aria-hidden />
        </EmptyIcon>
        <EmptyTitle>Can’t reach your agents</EmptyTitle>
        <EmptyDescription>{away}</EmptyDescription>
      </Empty>
    );
  return (
    <Empty className="h-full">
      <EmptyIcon>
        <BotOffIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>No agent ready</EmptyTitle>
      <EmptyDescription>
        Turn on an agent for one of your Computers
        {settings ? ', then come back here.' : ' in Connect’s Settings.'}
      </EmptyDescription>
      {settings ? (
        <EmptyActions>
          <Button onClick={onSettings}>Open Settings</Button>
        </EmptyActions>
      ) : null}
    </Empty>
  );
}

function Said({ line }: { readonly line: Line }) {
  switch (line._tag) {
    case 'Said':
      return <Message from="user">{line.text}</Message>;
    case 'Reply':
      return (
        <Message from="reply">
          <Markdown>{line.text}</Markdown>
        </Message>
      );
    case 'Doing':
      return (
        <Message from="reply">
          <Activity>{line.text}</Activity>
        </Message>
      );
    case 'Noted':
      return (
        <Message from="reply">
          <p className="flex items-start gap-1.5 text-caption text-muted-foreground">
            <InfoIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {line.text}
          </p>
        </Message>
      );
    case 'Failed':
      return (
        <Message from="reply">
          <p
            role="alert"
            className="flex items-start gap-1.5 text-body text-destructive"
          >
            <CircleAlertIcon aria-hidden className="mt-1 size-4 shrink-0" />
            {line.why}
          </p>
        </Message>
      );
    case 'Held':
      return null;
  }
}

export function Body(self: BodyProps) {
  const { model, props, send, cards, inputOf } = self;
  const field = useRef<HTMLTextAreaElement>(null);
  const [covers, setCovers] = useState(false);
  useImmersive(covers);
  const lines = linesOf(self);
  const running = runningOf(self);
  const reason = reasonOf(self);
  const { answers } = model;
  const loads = model.cards;
  const draw = useCallback(
    (line: Line) =>
      line._tag === 'Held' ? (
        <Message from="reply">
          <Held
            line={line}
            card={cards.get(line.action)}
            load={cardLoadOf(loads, line.approval)}
            input={inputOf(line.action)}
            answering={line.approval in answers}
            onAnswer={(approve) =>
              send({ _tag: 'Answered', approval: line.approval, approve })
            }
          />
        </Message>
      ) : (
        <Said line={line} />
      ),
    [cards, inputOf, answers, loads, send],
  );
  return (
    <Launcher
      label={`Chat about ${props.title}`}
      open={model.open}
      onOpenChange={(open) => send({ _tag: open ? 'Opened' : 'Closed' })}
      full={model.full}
      onFullChange={(full) => send({ _tag: 'Resized', full })}
      onCovers={setCovers}
      className={SCREEN_EDGES}
      focusOnOpen={field}
      header={<Header self={self} />}
      dock={
        <Composer
          onSend={(form) => {
            const text = String(new FormData(form).get('text') ?? '');
            if (text.trim() === '') return;
            form.reset();
            send({ _tag: 'Sent', text });
          }}
          running={running}
          onStop={() => send({ _tag: 'Stopped' })}
          sendDisabled={reason !== null || choicesOf(self) === null}
          reason={lines.length === 0 ? undefined : (reason ?? undefined)}
        >
          <ComposerTextarea
            ref={field}
            name="text"
            placeholder={`Ask about ${props.title}`}
            aria-label={`Message about ${props.title}`}
          />
        </Composer>
      }
    >
      {lines.length === 0 && reason !== null ? (
        <NoAgent
          away={agentsAwayOf(self)}
          settings={model.settings}
          onSettings={() => send({ _tag: 'SettingsAsked' })}
        />
      ) : lines.length === 0 ? (
        <Ready title={props.title} />
      ) : (
        <Transcript items={lines} keyOf={keyOf} pinned={pinnedOf(lines)} follow>
          {draw}
        </Transcript>
      )}
    </Launcher>
  );
}
