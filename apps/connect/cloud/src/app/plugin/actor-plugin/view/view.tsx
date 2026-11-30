import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { router } from '../../../logic/shared/index.ts';
import {
  Loading,
  NoComputer,
  SignedOut,
  StatusLine,
} from '../../../view/shared/index.ts';
import { aboutOf, runningOn, troubledOn } from '../logic/shared/index.ts';
import type { PluginShape } from '../logic/shared/index.ts';
import { Notice } from './notice.tsx';

type BodyProps = ViewPropsOf<typeof PluginShape> & {
  readonly ui: ReactNode;
};

export function Body(self: BodyProps) {
  const { model, send } = self;
  const about = aboutOf(self);
  if (about === null)
    return (
      <p className="pt-4 text-body text-muted-foreground">
        This App has no Plugin called {model.plugin}.
      </p>
    );
  if (model.heard && model.account === null) return <SignedOut />;
  if (model.account === null || !model.account.listed) return <Loading />;
  if (model.account.computers.length === 0) return <NoComputer />;
  if (runningOn(self).length === 0) {
    const computers = model.account.computers;
    return (
      <section className="flex flex-col gap-4 pt-2">
        <h1 className="text-title capitalize">{about.name}</h1>
        <Notice
          title={`Add ${about.name}`}
          actions={computers.map((computer) => (
            <Button
              key={computer.id}
              variant={computers.length === 1 ? 'primary' : 'secondary'}
              disabled={computer.busy.length > 0}
              onClick={() => send({ _tag: 'TurnedOn', computer: computer.id })}
            >
              {computers.length === 1 ? 'Add it' : `Add it to ${computer.name}`}
            </Button>
          ))}
        >
          {about.about}
          {computers.length > 1 &&
            ` Each Instance keeps its own data for ${about.name}.`}
        </Notice>
      </section>
    );
  }
  const troubled = troubledOn(self);
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      {troubled.length > 0 && (
        <ul
          aria-label={`Instances of ${about.name} that aren’t ready`}
          className="flex flex-col gap-1 pb-3"
        >
          {troubled.map((each) => (
            <li key={each.key}>
              <Router.Link
                to={router.Computers.Status({
                  id: each.computer,
                  name: model.plugin,
                  instance: each.instance,
                })}
                className="flex min-h-11 items-center gap-2 rounded-lg bg-muted px-3 text-caption focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="shrink-0 text-foreground">{each.label}</span>
                <StatusLine status={each.status} />
              </Router.Link>
            </li>
          ))}
        </ul>
      )}
      {self.ui}
    </section>
  );
}
