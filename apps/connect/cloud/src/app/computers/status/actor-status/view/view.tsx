import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { router } from '../../../../logic/shared/index.ts';
import {
  OnlineLine,
  SignedOut,
  StatusLine,
} from '../../../../view/shared/index.ts';
import {
  busyOf,
  computerOf,
  enabledOf,
  onlineOf,
  statusOf,
} from '../logic/shared/index.ts';
import type { StatusShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof StatusShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  if (model.heard && model.account === null) return <SignedOut />;
  if (model.account === null || !model.account.listed)
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  const computer = computerOf(self);
  if (computer === null)
    return (
      <p className="text-sm text-muted-foreground">
        You have no Computer {model.computer}.
      </p>
    );
  const status = statusOf(self);
  const enabled = enabledOf(self);
  const busy = busyOf(self);
  const { online, seen } = onlineOf(self);
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <nav
          aria-label="Breadcrumb"
          className="flex gap-1.5 text-xs text-muted-foreground"
        >
          <Router.Link to={router.Computers()} className="hover:underline">
            Computers
          </Router.Link>
          <span aria-hidden>/</span>
          <Router.Link
            to={router.Computers.Computer({ id: computer.id })}
            className="hover:underline"
          >
            {computer.name}
          </Router.Link>
        </nav>
        <h1 className="text-2xl font-semibold tracking-tight">
          {model.plugin}
        </h1>
        <OnlineLine online={online} seen={seen} />
      </header>
      {enabled ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <span className="min-w-0 flex-1 text-sm" aria-label="Plugin Status">
            <StatusLine status={status} />
          </span>
          {status?.state === 'Ready' && (
            <Router.Link
              to={router.Plugin({ name: model.plugin })}
              className="text-sm underline underline-offset-4"
            >
              Open
            </Router.Link>
          )}
          <Button
            variant={status?.state === 'Failed' ? 'default' : 'outline'}
            size="sm"
            disabled={busy}
            onClick={() => send({ _tag: 'Restarted' })}
          >
            Restart
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">
            {model.plugin} is off on {computer.name}.
          </p>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => send({ _tag: 'Toggled', enabled: true })}
          >
            Turn on
          </Button>
        </div>
      )}
      {(model.problem ?? model.account.problem) !== null && (
        <p role="alert" className="text-sm text-destructive">
          {model.problem ?? model.account.problem}
        </p>
      )}
      {enabled && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Log</h2>
          <pre className="max-h-96 overflow-auto rounded-xl border border-border bg-card p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {model.log.length === 0
              ? 'Nothing logged yet.'
              : model.log.join('\n')}
          </pre>
        </div>
      )}
      {enabled && (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">
            Turning it off stops it on {computer.name}. Its data stays there.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => send({ _tag: 'Toggled', enabled: false })}
          >
            Turn off
          </Button>
        </div>
      )}
    </section>
  );
}
