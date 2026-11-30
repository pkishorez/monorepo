import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { router } from '../../../../logic/shared/index.ts';
import {
  DeleteInstance,
  Loading,
  OnlineLine,
  SignedOut,
  StatusLine,
} from '../../../../view/shared/index.ts';
import {
  busyOf,
  computerOf,
  instanceOf,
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
  const instance = instanceOf(self);
  const status = statusOf(self);
  const busy = busyOf(self);
  const { online, seen } = onlineOf(self);
  const problem = model.problem ?? model.account.problem;
  const at = { plugin: model.plugin, name: model.instance };
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 pt-2">
        <h1 className="text-title">
          {model.plugin}/{model.instance}
        </h1>
        <span className="flex flex-wrap items-center gap-x-3">
          <Router.Link
            to={router.Computers.Computer({ id: computer.id })}
            className="text-caption text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {computer.name}
          </Router.Link>
          <OnlineLine online={online} seen={seen} />
          {instance !== null && (
            <span className="text-caption text-muted-foreground">
              {instance.runner}
            </span>
          )}
        </span>
      </header>
      {instance === null ? (
        <p className="text-body text-muted-foreground">
          {computer.name} has no Instance {model.plugin}/{model.instance}.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <span className="min-w-0 flex-1" aria-label="Plugin Status">
            <StatusLine status={status} />
          </span>
          {instance.running && (
            <Button
              variant={status?._tag === 'Failed' ? 'primary' : 'secondary'}
              disabled={busy}
              onClick={() => send({ _tag: 'Restarted' })}
            >
              Restart
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              send({
                _tag: 'InstanceChanged',
                change: { _tag: instance.running ? 'Stop' : 'Start', ...at },
              })
            }
          >
            {instance.running ? 'Stop' : 'Start'}
          </Button>
          <DeleteInstance
            label={`${model.plugin}/${model.instance}`}
            computer={computer.name}
            disabled={busy}
            onDelete={() =>
              send({
                _tag: 'InstanceChanged',
                change: { _tag: 'Delete', ...at },
              })
            }
          />
        </div>
      )}
      {problem !== null && (
        <p role="alert" className="text-body text-destructive">
          {problem}
        </p>
      )}
      {instance !== null && (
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
    </section>
  );
}
