import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { describeStatus, router } from '../../../logic/shared/index.ts';
import { pluginsShown } from '../logic/shared/index.ts';
import type { HomeShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof HomeShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  if (model.account === null)
    return (
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Connect</h1>
        <p className="text-sm text-muted-foreground">
          Reach your own Computers from any device, and use the Plugins they
          run. Sign in to start.
        </p>
      </section>
    );
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Plugins</h1>
        {model.computers.length > 0 && (
          <div
            role="group"
            aria-label="Computer Filter"
            className="flex flex-wrap gap-2"
          >
            {[{ id: null, name: 'All' }, ...model.computers].map((computer) => (
              <Button
                key={computer.id ?? 'all'}
                size="sm"
                variant={model.filter === computer.id ? 'default' : 'outline'}
                aria-pressed={model.filter === computer.id}
                onClick={() =>
                  send({ _tag: 'Filtered', computer: computer.id })
                }
              >
                {computer.name}
              </Button>
            ))}
          </div>
        )}
      </header>
      {model.problem !== null && (
        <p role="alert" className="text-sm text-destructive">
          {model.problem}
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {pluginsShown(self).map((plugin) => (
          <li
            key={plugin.name}
            className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-medium">{plugin.name}</h2>
              {plugin.computers.length > 0 && (
                <Router.Link
                  to={router.Plugin({ name: plugin.name })}
                  className="text-sm underline underline-offset-4"
                >
                  Open
                </Router.Link>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{plugin.about}</p>
            {plugin.computers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Not on any Computer here.{' '}
                <Router.Link
                  to={router.Computers()}
                  className="underline underline-offset-4"
                >
                  Turn it on under Computers
                </Router.Link>
                .
              </p>
            ) : (
              <ul className="flex flex-col gap-1 text-sm">
                {plugin.computers.map((computer) => (
                  <li key={computer.id} className="flex gap-2">
                    <span>{computer.name}</span>
                    <Router.Link
                      to={router.Computers.Status({
                        id: computer.id,
                        name: plugin.name,
                      })}
                      className="text-muted-foreground hover:underline"
                    >
                      {describeStatus(computer.statuses[plugin.name])}
                    </Router.Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
