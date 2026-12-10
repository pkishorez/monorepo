import { PlusIcon } from 'lucide-react';
import { PageShell } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  botShownOf,
  busyOf,
  canSaveOf,
  heardOf,
  linkOf,
  linkText,
  needsYouOf,
  problemsOf,
  sessionShownOf,
} from '../logic/shared/index.ts';
import { Ask } from './ask.tsx';
import { BackTitle, Notice, stateOf, UnderTitle } from './bits.tsx';
import { Bot } from './bot.tsx';
import { Bots } from './bots.tsx';
import { Editor } from './editor.tsx';
import { Inbox } from './inbox.tsx';
import type { BodyProps } from './props.ts';
import { Session } from './session.tsx';

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-3">
      {[0.6, 0.45, 0.7].map((width) => (
        <Skeleton
          key={width}
          className="h-12 rounded-xl"
          style={{ width: `${width * 100}%` }}
        />
      ))}
    </div>
  );
}

function Problems({ self }: { readonly self: BodyProps }) {
  const problems = problemsOf(self);
  return (
    <>
      {problems.map((problem) => (
        <Notice key={problem.computer}>{problem.text}</Notice>
      ))}
      {self.model.problem !== null && (
        <Notice tone="alert">{self.model.problem}</Notice>
      )}
    </>
  );
}

function Tabs({ self }: { readonly self: BodyProps }) {
  const { send } = self;
  const count = needsYouOf(self);
  return (
    <SegmentedControl
      aria-label="Show"
      value={self.model.page._tag === 'Bots' ? 'bots' : 'inbox'}
      onValueChange={(next) =>
        send(next === 'bots' ? { _tag: 'BotsShown' } : { _tag: 'InboxShown' })
      }
    >
      <SegmentedControlItem value="inbox">
        Inbox{count > 0 && <span className="ms-1.5 tabular-nums">{count}</span>}
      </SegmentedControlItem>
      <SegmentedControlItem value="bots">Bots</SegmentedControlItem>
    </SegmentedControl>
  );
}

function Shared({ self }: { readonly self: BodyProps }) {
  const link = linkOf(self);
  if (link === null) return null;
  return (
    <section
      aria-label="Shared link"
      className="flex items-center gap-3 rounded-2xl bg-muted py-2 ps-4 pe-2"
    >
      <div className="min-w-0 flex-1">
        <p className="text-control">Which bot is this for?</p>
        <p className="truncate text-caption text-muted-foreground">
          {linkText(link.url)}
        </p>
      </div>
      <Button
        variant="ghost"
        onClick={() => self.send({ _tag: 'LinkDropped', id: link.id })}
      >
        Cancel
      </Button>
    </section>
  );
}

function Home({ self }: { readonly self: BodyProps }) {
  const { send } = self;
  const onBots = self.model.page._tag === 'Bots';
  return (
    <PageShell
      title="Bot"
      end={
        <Button
          variant="ghost"
          size="icon"
          aria-label="New bot"
          onClick={() => send({ _tag: 'NewBotAsked' })}
        >
          <PlusIcon aria-hidden />
        </Button>
      }
    >
      <div className="flex flex-1 flex-col gap-5">
        <Tabs self={self} />
        <Shared self={self} />
        <Problems self={self} />
        {!heardOf(self) ? (
          <Loading />
        ) : onBots ? (
          <Bots self={self} />
        ) : (
          <Inbox self={self} />
        )}
      </div>
    </PageShell>
  );
}

function Gone({
  self,
  what,
}: {
  readonly self: BodyProps;
  readonly what: string;
}) {
  return (
    <PageShell
      title={
        <BackTitle
          label="Inbox"
          onBack={() => self.send({ _tag: 'InboxShown' })}
        >
          {what}
        </BackTitle>
      }
    >
      {heardOf(self) ? (
        <p className="text-body text-muted-foreground">
          It isn’t there any more.
        </p>
      ) : (
        <Loading />
      )}
    </PageShell>
  );
}

function BotPage({ self }: { readonly self: BodyProps }) {
  const bot = botShownOf(self);
  if (bot === null) return <Gone self={self} what="Bot" />;
  return (
    <PageShell
      title={
        <BackTitle label="Bots" onBack={() => self.send({ _tag: 'BackAsked' })}>
          {bot.name}
        </BackTitle>
      }
      subtitle={<UnderTitle>{bot.computerName}</UnderTitle>}
      dock={
        <Ask
          self={self}
          placeholder={`Ask ${bot.name}…`}
          reason={bot.online ? undefined : `${bot.computerName} is away.`}
        />
      }
    >
      <div className="flex flex-col gap-5">
        <Problems self={self} />
        <Bot self={self} bot={bot} />
      </div>
    </PageShell>
  );
}

function SessionPage({ self }: { readonly self: BodyProps }) {
  const session = sessionShownOf(self);
  if (session === null) return <Gone self={self} what="Session" />;
  const running = session.state === 'running';
  return (
    <PageShell
      title={
        <BackTitle
          label={session.botName}
          onBack={() => self.send({ _tag: 'BackAsked' })}
        >
          {session.title}
        </BackTitle>
      }
      subtitle={
        <UnderTitle>
          {session.botName} · {stateOf(session).text}
        </UnderTitle>
      }
      dock={
        <Ask
          self={self}
          placeholder={`Reply to ${session.botName}`}
          running={running}
          stopping={busyOf(self, 'stop')}
          reason={
            session.online ? undefined : `${session.computerName} is away.`
          }
        />
      }
    >
      <div className="flex flex-col gap-5">
        <Problems self={self} />
        <Session self={self} session={session} />
      </div>
    </PageShell>
  );
}

function EditorPage({ self }: { readonly self: BodyProps }) {
  const { model, send } = self;
  const page = model.page;
  const isNew = page._tag === 'Editor' && page.id === null;
  const saving = busyOf(self, 'save');
  return (
    <PageShell
      title={
        <BackTitle
          label={isNew ? 'Bots' : model.draft.name}
          onBack={() => send({ _tag: 'BackAsked' })}
        >
          {isNew ? 'New bot' : 'Edit bot'}
        </BackTitle>
      }
      dock={
        <Button
          className="w-full"
          disabled={!canSaveOf(self)}
          onClick={() => send({ _tag: 'SaveAsked' })}
        >
          {saving ? (
            <Spinner aria-label="Saving" />
          ) : isNew ? (
            'Make bot'
          ) : (
            'Save'
          )}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {model.problem !== null && (
          <Notice tone="alert">{model.problem}</Notice>
        )}
        <Editor self={self} />
        {!isNew && (
          <Button
            variant="ghost"
            className="self-start text-(--failed-foreground,var(--destructive))"
            onClick={() => send({ _tag: 'RemoveAsked' })}
          >
            Remove this bot
          </Button>
        )}
      </div>
    </PageShell>
  );
}

export function Body(self: BodyProps) {
  switch (self.model.page._tag) {
    case 'Inbox':
    case 'Bots':
      return <Home self={self} />;
    case 'Bot':
      return <BotPage self={self} />;
    case 'Session':
      return <SessionPage self={self} />;
    case 'Editor':
      return <EditorPage self={self} />;
  }
}
