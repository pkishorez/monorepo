import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Badge } from '@kestack/web-platform/ui-deprecated/components/badge';
import { Switch } from '@kestack/web-platform/ui-deprecated/components/switch';
import { router } from '../../../../logic/shared/index.ts';
import {
  OnlineLine,
  SignedOut,
  StatusLine,
} from '../../../../view/shared/index.ts';
import { shownComputer } from '../logic/shared/index.ts';
import type { ComputerShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ComputerShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  if (model.heard && model.account === null) return <SignedOut />;
  if (model.account === null || !model.account.listed)
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  const computer = shownComputer(self);
  if (computer === null)
    return (
      <p className="text-sm text-muted-foreground">
        You have no Computer {model.id}.{' '}
        <Router.Link
          to={router.Computers()}
          className="underline underline-offset-4"
        >
          See your Computers
        </Router.Link>
      </p>
    );
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Router.Link
          to={router.Computers()}
          className="w-fit text-xs text-muted-foreground hover:underline"
        >
          Computers
        </Router.Link>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          {computer.name}
          {computer.outdated && <Badge variant="outline">Outdated</Badge>}
        </h1>
        <OnlineLine online={computer.online} seen={computer.seen} />
      </header>
      {model.account.problem !== null && (
        <p role="alert" className="text-sm text-destructive">
          {model.account.problem}
        </p>
      )}
      <ul
        aria-label="Plugins"
        className="divide-y divide-border rounded-xl border border-border bg-card"
      >
        {computer.plugins.map((plugin) => (
          <li key={plugin.name} className="flex items-start gap-3 px-4 py-3">
            <Switch
              id={`run-${plugin.name}`}
              className="mt-0.5"
              checked={plugin.enabled}
              disabled={plugin.busy}
              onCheckedChange={(enabled) =>
                send({ _tag: 'Toggled', plugin: plugin.name, enabled })
              }
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <label htmlFor={`run-${plugin.name}`} className="font-medium">
                {plugin.name}
              </label>
              <p className="text-sm text-muted-foreground">{plugin.about}</p>
              {plugin.enabled && (
                <Router.Link
                  to={router.Computers.Status({
                    id: computer.id,
                    name: plugin.name,
                  })}
                  className="w-fit text-sm hover:underline"
                >
                  <StatusLine status={plugin.status} />
                </Router.Link>
              )}
            </div>
            {plugin.enabled && plugin.status?.state === 'Ready' && (
              <Router.Link
                to={router.Plugin({ name: plugin.name })}
                className="text-sm underline underline-offset-4"
              >
                Open
              </Router.Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
