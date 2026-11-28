import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import {
  describeStatus,
  isOnline,
  router,
} from '../../../logic/shared/index.ts';
import { choicesOf, isBusy, secondsAgo } from '../logic/shared/index.ts';
import type { ComputersShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ComputersShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  if (model.account === null)
    return (
      <p className="text-sm text-muted-foreground">
        Sign in to see your Computers.
      </p>
    );
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Computers</h1>
        <p className="text-sm text-muted-foreground">
          Each Computer runs only the Plugins you turn on for it.
        </p>
      </header>
      {model.problem !== null && (
        <p role="alert" className="text-sm text-destructive">
          {model.problem}
        </p>
      )}
      {!model.listed && (
        <p className="text-sm text-muted-foreground">Loading…</p>
      )}
      {model.listed && model.computers.length === 0 && (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No Computer yet. Run <code>ke-connect serve</code> on one, signed in
          as you.
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {model.computers.map((computer) => {
          const online = isOnline(computer, model.at);
          return (
            <li
              key={computer.id}
              aria-label={computer.name}
              className="rounded-xl border border-border bg-card"
            >
              <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                <span
                  aria-hidden
                  className={
                    online
                      ? 'size-2 rounded-full bg-positive'
                      : 'size-2 rounded-full bg-muted-foreground'
                  }
                />
                <h2 className="flex-1 font-medium">{computer.name}</h2>
                {computer.outdated && <Badge variant="outline">Outdated</Badge>}
                <span className="text-xs text-muted-foreground tabular-nums">
                  {online ? 'Online' : 'Offline'} · seen{' '}
                  {secondsAgo(self, computer.lastSeen)} s ago
                </span>
              </div>
              <ul className="divide-y divide-border">
                {choicesOf(self, computer.id).map((choice) => (
                  <li
                    key={choice.name}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <Switch
                      checked={choice.enabled}
                      disabled={isBusy(self, computer.id, choice.name)}
                      aria-label={`Run ${choice.name} on ${computer.name}`}
                      onCheckedChange={(enabled) =>
                        send({
                          _tag: 'Toggled',
                          computer: computer.id,
                          plugin: choice.name,
                          enabled,
                        })
                      }
                    />
                    <span className="flex-1 text-sm">{choice.name}</span>
                    {choice.enabled && (
                      <Router.Link
                        to={router.Computers.Status({
                          id: computer.id,
                          name: choice.name,
                        })}
                        className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                      >
                        {describeStatus(computer.statuses[choice.name])}
                      </Router.Link>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
