import { CloudOffIcon, SparklesIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  appsOf,
  type ComputerPageShape,
  pageOf,
} from '../logic/shared/index.ts';
import {
  ConnectCommand,
  Failure,
} from '../../../../../../../view/shared/index.ts';
import { Agents } from './agents.tsx';
import { Apps } from './apps.tsx';
import { Keys } from './keys.tsx';
import { Models } from './models.tsx';

type Self = ViewPropsOf<typeof ComputerPageShape>;

const COLUMN_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] @3xl/page:px-8';

function Note({
  title,
  children,
}: {
  readonly title: string;
  readonly children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/60 p-4">
      <p className="text-bar text-pretty">{title}</p>
      {children}
    </div>
  );
}

function Loading() {
  return (
    <div
      aria-busy
      className="flex flex-col gap-3"
      aria-label="Asking the Computer"
    >
      <Skeleton className="h-4 w-24" />
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} className="h-14 w-full rounded-control" />
      ))}
      <Skeleton className="mt-4 h-4 w-20" />
      <Skeleton className="h-14 w-full rounded-control" />
    </div>
  );
}

function Banner({
  found,
  onTurnOn,
  onDismiss,
}: {
  readonly found: ReadonlyArray<string>;
  readonly onTurnOn: () => void;
  readonly onDismiss: () => void;
}) {
  return (
    <div className="flex animate-arrive items-start gap-3 rounded-xl bg-muted/60 py-2 pr-1 pl-3 motion-reduce:animate-none">
      <SparklesIcon
        aria-hidden
        className="mt-2 size-4 shrink-0 text-muted-foreground"
      />
      <p className="min-w-0 flex-1 py-1.5 text-label text-pretty">
        {`Found ${found.join(', ')}, signed in and ready. Turn ${found.length === 1 ? 'it' : 'them'} on for apps?`}
      </p>
      <Button size="sm" onClick={onTurnOn}>
        Turn on
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Not now"
        onClick={onDismiss}
      >
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}

function Setup({ self }: { readonly self: Self }) {
  const page = pageOf(self);
  const { send } = self;
  switch (page._tag) {
    case 'Gone':
      return <Note title="This Computer is no longer on your Account." />;
    case 'Offline':
      return (
        <Note title={`${page.name} is offline`}>
          <p className="flex items-center gap-2 text-caption text-pretty text-muted-foreground">
            <CloudOffIcon aria-hidden className="size-4 shrink-0" />
            Its agents, models and keys show here when it is back.
          </p>
        </Note>
      );
    case 'Loading':
      return <Loading />;
    case 'TooOld':
      return (
        <Note title={`Update ke-connect on ${page.name} to use agents`}>
          <p className="text-caption text-pretty text-muted-foreground">
            Run this on {page.name}; it updates in place.
          </p>
          <ConnectCommand />
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => send({ _tag: 'Retried' })}
          >
            Check again
          </Button>
        </Note>
      );
    case 'Unreachable':
      return (
        <Failure
          attempt={`Couldn’t reach ${page.name}.`}
          reason={page.why}
          onRetry={() => send({ _tag: 'Retried' })}
        />
      );
    case 'Ready':
      return (
        <div className="flex flex-col">
          {(page.failed !== null || page.found.length > 0) && (
            <div className="mb-4 flex flex-col gap-4">
              {page.failed !== null && (
                <Failure
                  attempt={page.failed.attempt}
                  reason={page.failed.why}
                  onDismiss={() => send({ _tag: 'FailureDismissed' })}
                />
              )}
              {page.found.length > 0 && (
                <Banner
                  found={page.found}
                  onTurnOn={() => send({ _tag: 'FoundTurnedOn' })}
                  onDismiss={() => send({ _tag: 'FoundDismissed' })}
                />
              )}
            </div>
          )}
          <Agents
            name={page.name}
            agents={page.agents}
            onTurn={(provider, on) =>
              send({ _tag: 'AgentTurned', provider, on })
            }
            onCheck={() => send({ _tag: 'Retried' })}
          />
          <Models
            name={page.name}
            models={page.models}
            options={page.options}
            busy={page.modelsBusy}
            onAdd={(model) => send({ _tag: 'ModelAdded', model })}
            onSort={(models) => send({ _tag: 'ModelsSorted', models })}
            onEffort={(model, effort) =>
              send({ _tag: 'ModelEffortSet', model, effort })
            }
            onRemove={(model) => send({ _tag: 'ModelRemoved', model })}
          />
          <Keys
            name={page.name}
            keys={page.keys}
            onSave={(name, value) => send({ _tag: 'KeySaved', name, value })}
            onRemove={(name) => send({ _tag: 'KeyRemoved', name })}
          />
        </div>
      );
  }
}

export function Body(self: Self) {
  const name = self.props.computer?.name ?? 'This Computer';
  return (
    <div className={COLUMN_CLASS}>
      <Setup self={self} />
      <Apps name={name} apps={appsOf(self)} />
    </div>
  );
}
