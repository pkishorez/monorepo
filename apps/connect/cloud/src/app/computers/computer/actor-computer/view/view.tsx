import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { router } from '../../../../logic/shared/index.ts';
import {
  DeleteInstance,
  Loading,
  OnlineLine,
  SignedOut,
  StatusLine,
} from '../../../../view/shared/index.ts';
import { shownComputer } from '../logic/shared/index.ts';
import { AddInstance } from './add-instance.tsx';
import type { ComputerShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ComputerShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  if (model.heard && model.account === null) return <SignedOut />;
  if (model.account === null || !model.account.listed) return <Loading />;
  const computer = shownComputer(self);
  if (computer === null)
    return (
      <p className="pt-4 text-body text-muted-foreground">
        You have no Computer {model.id}.
      </p>
    );
  return (
    <section className="flex flex-col gap-6 pt-2">
      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-2 text-title">
          <span className="truncate">{computer.name}</span>
          {computer.outdated && <Badge variant="outline">Outdated</Badge>}
        </h1>
        <OnlineLine online={computer.online} seen={computer.seen} />
      </header>
      {model.account.problem !== null && (
        <p role="alert" className="text-body text-destructive">
          {model.account.problem}
        </p>
      )}
      <ul
        aria-label="Instances"
        className="flex flex-col divide-y divide-border"
      >
        {computer.instances.map((instance) => (
          <li key={instance.key} className="flex flex-col gap-2 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-label">{instance.key}</span>
              <Badge variant="outline">{instance.runner}</Badge>
              <span className="flex-1" />
              <Button
                variant="secondary"
                disabled={instance.busy}
                onClick={() =>
                  send({
                    _tag: 'InstanceChanged',
                    change: {
                      _tag: instance.running ? 'Stop' : 'Start',
                      plugin: instance.plugin,
                      name: instance.name,
                    },
                  })
                }
              >
                {instance.running ? 'Stop' : 'Start'}
              </Button>
              <DeleteInstance
                label={instance.key}
                computer={computer.name}
                disabled={instance.busy}
                onDelete={() =>
                  send({
                    _tag: 'InstanceChanged',
                    change: {
                      _tag: 'Delete',
                      plugin: instance.plugin,
                      name: instance.name,
                    },
                  })
                }
              />
            </div>
            <Router.Link
              to={router.Computers.Status({
                id: computer.id,
                name: instance.plugin,
                instance: instance.name,
              })}
              aria-label={`${instance.key} on ${computer.name}: status and log`}
              className="-mx-3 flex min-h-11 items-center gap-2 rounded-lg px-3 transition-colors duration-150 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="min-w-0 flex-1">
                <StatusLine status={instance.status} />
              </span>
              <span className="text-caption text-muted-foreground">Log</span>
              <ChevronRightIcon
                aria-hidden
                className="size-4 text-muted-foreground"
              />
            </Router.Link>
          </li>
        ))}
      </ul>
      <AddInstance
        plugins={computer.catalog.map(({ name }) => name)}
        onAdd={(change) => send({ _tag: 'InstanceChanged', change })}
      />
    </section>
  );
}
