import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Badge } from '@kestack/web-platform/ui-deprecated/components/badge';
import { router } from '../../../logic/shared/index.ts';
import {
  NoComputer,
  OnlineLine,
  SignedOut,
} from '../../../view/shared/index.ts';
import { computersListed } from '../logic/shared/index.ts';
import type { ComputersShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ComputersShape>;

export function Body(self: BodyProps) {
  const { account } = self.model;
  if (self.model.heard && account === null) return <SignedOut />;
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Computers</h1>
        <p className="text-sm text-muted-foreground">
          Each Computer runs only the Plugins you turn on for it.
        </p>
      </header>
      {account?.problem != null && (
        <p role="alert" className="text-sm text-destructive">
          Couldn’t load your Computers: {account.problem}
        </p>
      )}
      {account?.listed !== true && (
        <p className="text-sm text-muted-foreground">Loading…</p>
      )}
      {account?.listed === true && account.computers.length === 0 && (
        <NoComputer />
      )}
      <ul className="flex flex-col gap-3">
        {computersListed(self).map((computer) => (
          <li
            key={computer.id}
            className="group relative flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-colors duration-150 has-[a:hover]:bg-muted/50"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 className="flex items-center gap-2 font-medium">
                <Router.Link
                  to={router.Computers.Computer({ id: computer.id })}
                  className="truncate after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
                >
                  {computer.name}
                </Router.Link>
                {computer.outdated && <Badge variant="outline">Outdated</Badge>}
              </h2>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <OnlineLine online={computer.online} seen={computer.seen} />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {computer.plugins === 0
                    ? 'No Plugins on'
                    : computer.plugins === 1
                      ? '1 Plugin on'
                      : `${computer.plugins} Plugins on`}
                </span>
              </p>
            </div>
            <ChevronRightIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-has-[a:hover]:translate-x-0.5"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
