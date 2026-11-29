import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { router } from '../../../logic/shared/index.ts';
import {
  NoComputer,
  Notice,
  SignedOut,
  StatusLine,
} from '../../../view/shared/index.ts';
import { aboutOf, runningOn } from '../logic/shared/index.ts';
import type { PluginShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof PluginShape> & {
  readonly ui: ReactNode;
};

export function Body(self: BodyProps) {
  const { model, send } = self;
  const about = aboutOf(self);
  if (about === null)
    return (
      <p className="text-sm text-muted-foreground">
        This App has no Plugin called {model.plugin}.
      </p>
    );
  if (model.heard && model.account === null) return <SignedOut />;
  if (model.account === null || !model.account.listed)
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (model.account.computers.length === 0) return <NoComputer />;
  const on = runningOn(self);
  if (on.length === 0) {
    return (
      <section className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold tracking-tight">{about.name}</h1>
        <Notice>
          <p className="max-w-prose">{about.about}</p>
          <p>It isn’t turned on for any of your Computers yet.</p>
          <div className="flex flex-wrap gap-2 pt-2">
            {model.account.computers.map((computer) => (
              <Button
                key={computer.id}
                variant={
                  model.account?.computers.length === 1 ? 'default' : 'outline'
                }
                disabled={computer.busy.includes(model.plugin)}
                onClick={() =>
                  send({ _tag: 'TurnedOn', computer: computer.id })
                }
              >
                Turn on for {computer.name}
              </Button>
            ))}
          </div>
          {model.account.computers.length > 1 && (
            <p className="pt-1 text-xs">
              Each Computer keeps its own data for {about.name}.
            </p>
          )}
        </Notice>
      </section>
    );
  }
  return (
    <section className="flex flex-col gap-4">
      <ul
        aria-label={`Computers ${about.name} runs on`}
        className="-my-1 flex flex-nowrap gap-x-4 overflow-x-auto py-1 text-xs whitespace-nowrap"
      >
        {on.map((computer) => (
          <li key={computer.id} className="shrink-0">
            <Router.Link
              to={router.Computers.Status({
                id: computer.id,
                name: model.plugin,
              })}
              className="inline-flex items-center gap-2 rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="text-muted-foreground">{computer.name}</span>
              <StatusLine status={computer.statuses[model.plugin]} />
            </Router.Link>
          </li>
        ))}
      </ul>
      {self.ui}
    </section>
  );
}
