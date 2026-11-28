import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { describeStatus, router } from '../../../../logic/shared/index.ts';
import { onlineOf, statusOf } from '../logic/shared/index.ts';
import type { StatusShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof StatusShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  if (model.account === null)
    return (
      <p className="text-sm text-muted-foreground">
        Sign in to see this Plugin.
      </p>
    );
  if (model.heard && model.row === null)
    return (
      <p className="text-sm text-muted-foreground">
        You have no Computer {model.computer}.
      </p>
    );
  const status = statusOf(self);
  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <Router.Link
          to={router.Computers()}
          className="text-xs text-muted-foreground hover:underline"
        >
          Computers
        </Router.Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          {model.plugin} on {model.row?.name ?? model.computer}
        </h1>
        <p className="text-sm text-muted-foreground">
          {onlineOf(self) ? 'Online' : 'Offline'}
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card px-4 py-3">
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={model.enabled === true}
            disabled={model.busy || model.enabled === null}
            onCheckedChange={(enabled) => send({ _tag: 'Toggled', enabled })}
          />
          Runs on this Computer
        </label>
        <span className="flex-1 text-sm" aria-label="Plugin Status">
          {model.enabled === true ? describeStatus(status) : 'Off'}
        </span>
        {model.enabled === true && (
          <Button
            variant="outline"
            size="sm"
            disabled={model.busy}
            onClick={() => send({ _tag: 'Restarted' })}
          >
            Restart
          </Button>
        )}
        {model.enabled === true && status?.state === 'Ready' && (
          <Router.Link
            to={router.Plugin({ name: model.plugin })}
            className="text-sm underline underline-offset-4"
          >
            Open
          </Router.Link>
        )}
      </div>
      {model.problem !== null && (
        <p role="alert" className="text-sm text-destructive">
          {model.problem}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Log</h2>
        <pre className="max-h-96 overflow-auto rounded-xl border border-border bg-card p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
          {model.log.length === 0
            ? 'Nothing logged yet.'
            : model.log.join('\n')}
        </pre>
      </div>
    </section>
  );
}
