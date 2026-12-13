import { PlusIcon, SettingsIcon } from 'lucide-react';
import { PageShell, PageStack } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import { folderOf, seriesOf, statusOf } from '../logic/shared/index.ts';
import { History } from './history.tsx';
import { Home } from './home.tsx';
import { NewSeries } from './new-series.tsx';
import type { Self } from './props.ts';
import { Series } from './series.tsx';
import { Settings } from './settings.tsx';
import { Watching } from './watching.tsx';

function AddButton({ self }: { readonly self: Self }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(1.25rem+var(--safe-bottom,env(safe-area-inset-bottom))+var(--watch-room,0px))] z-sticky mx-auto flex w-full max-w-3xl justify-end pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] @3xl/page:pr-8">
      <button
        type="button"
        aria-label="New series"
        disabled={!self.props.computer.reachable}
        onClick={() => self.send({ _tag: 'Opened' })}
        className="pointer-events-auto flex size-14 touch-manipulation items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg outline-none transition-[scale,background-color] duration-150 ease-out select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:bg-muted disabled:text-muted-foreground motion-safe:active:scale-97 pointer-fine:hover:bg-primary/90"
      >
        <PlusIcon aria-hidden strokeWidth={2.25} className="size-6" />
      </button>
    </div>
  );
}

function Lines({ self }: { readonly self: Self }) {
  const { model, props, send } = self;
  const status = statusOf(self);
  return (
    <>
      {status && (
        <div role="status" className="flex items-center gap-2">
          <p className="flex-1 text-body text-muted-foreground">
            {status.line}
          </p>
          {status.settings && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => send({ _tag: 'SettingsOpened' })}
            >
              Settings
            </Button>
          )}
        </div>
      )}
      {model.notice && !model.folder && (
        <p role="status" className="text-body text-muted-foreground">
          {model.notice}
        </p>
      )}
      {model.problem && !model.draft && !model.folder && (
        <p role="alert" className="text-body text-destructive">
          {model.problem}
        </p>
      )}
      {model.unsaved.map(({ id, request }) => (
        <div key={id} role="alert" className="flex items-center gap-2">
          <p className="flex-1 text-body wrap-anywhere">
            {props.computer.name} didn’t confirm “{request.topic}”.
          </p>
          <Button
            variant="quiet"
            size="sm"
            onClick={() => send({ _tag: 'Dismissed', id })}
          >
            Dismiss
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!props.computer.reachable}
            onClick={() => send({ _tag: 'Resent', id })}
          >
            Send again
          </Button>
        </div>
      ))}
    </>
  );
}

export function Body(self: Self) {
  const { model, send } = self;
  const folder = folderOf(self);
  const some = (seriesOf(self)?.length ?? 0) > 0;
  return (
    <PageStack
      over={
        <>
          <NewSeries {...self} />
          <Watching self={self} />
        </>
      }
    >
      <PageShell
        end={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Settings"
            onClick={() => send({ _tag: 'SettingsOpened' })}
          >
            <SettingsIcon aria-hidden />
          </Button>
        }
      >
        <div className="flex flex-1 flex-col gap-6 pb-24">
          <Lines self={self} />
          <Home self={self} />
        </div>
        {some && <AddButton self={self} />}
      </PageShell>
      {model.settings && <Settings self={self} />}
      {folder && <Series self={self} job={folder} />}
      {folder && model.history && <History self={self} job={folder} />}
    </PageStack>
  );
}
