import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import { router } from '../../../../logic/shared/index.ts';
import {
  Loading,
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
  if (model.account === null || !model.account.listed) return <Loading />;
  const computer = computerOf(self);
  if (computer === null)
    return (
      <p className="pt-4 text-body text-muted-foreground">
        You have no Computer {model.computer}.
      </p>
    );
  const status = statusOf(self);
  const enabled = enabledOf(self);
  const busy = busyOf(self);
  const { online, seen } = onlineOf(self);
  const problem = model.problem ?? model.account.problem;
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 pt-2">
        <h1 className="text-title capitalize">{model.plugin}</h1>
        <span className="flex flex-wrap items-center gap-x-3">
          <Router.Link
            to={router.Computers.Computer({ id: computer.id })}
            className="text-caption text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {computer.name}
          </Router.Link>
          <OnlineLine online={online} seen={seen} />
        </span>
      </header>
      {enabled ? (
        <div className="flex items-center gap-3">
          <span className="min-w-0 flex-1" aria-label="Plugin Status">
            <StatusLine status={status} />
          </span>
          <Button
            variant={status?.state === 'Failed' ? 'primary' : 'secondary'}
            disabled={busy}
            onClick={() => send({ _tag: 'Restarted' })}
          >
            Restart
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-body text-muted-foreground">
            {model.plugin} is off on {computer.name}.
          </p>
          <Button
            disabled={busy}
            onClick={() => send({ _tag: 'Toggled', enabled: true })}
          >
            Turn on
          </Button>
        </div>
      )}
      {problem !== null && (
        <p role="alert" className="text-body text-destructive">
          {problem}
        </p>
      )}
      {enabled && (
        <pre
          role="region"
          aria-label="Log"
          className="max-h-[60dvh] overflow-auto rounded-xl bg-muted p-4 font-mono text-caption wrap-anywhere whitespace-pre-wrap"
        >
          {model.log.length === 0
            ? 'Nothing logged yet.'
            : model.log.join('\n')}
        </pre>
      )}
      {enabled && (
        <Dialog>
          <DialogTrigger
            render={
              <Button
                variant="ghost"
                className="-ml-3 self-start text-destructive"
              />
            }
            disabled={busy}
          >
            Turn off {model.plugin}
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Turn off {model.plugin}?</DialogTitle>
            <DialogDescription>
              It stops on {computer.name}. Its data stays there, and turning it
              on again picks up where it left off.
            </DialogDescription>
            <DialogActions>
              <DialogClose render={<Button variant="secondary" />}>
                Keep it on
              </DialogClose>
              <DialogClose
                render={<Button variant="destructive" />}
                onClick={() => send({ _tag: 'Toggled', enabled: false })}
              >
                Turn off
              </DialogClose>
            </DialogActions>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
