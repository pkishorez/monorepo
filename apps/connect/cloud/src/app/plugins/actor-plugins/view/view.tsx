import { useId } from 'react';
import { ChevronRightIcon, LaptopIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { router } from '../../../logic/shared/index.ts';
import {
  Loading,
  NoComputer,
  OnlineLine,
  SignedOut,
  StatusLine,
} from '../../../view/shared/index.ts';
import { computersListed, pluginsListed } from '../logic/shared/index.ts';
import type { PluginsShape } from '../logic/shared/index.ts';
import { PluginIcon } from './plugin-icon.tsx';

type BodyProps = ViewPropsOf<typeof PluginsShape>;

function Heading({
  id,
  children,
}: {
  readonly id: string;
  readonly children: string;
}) {
  return (
    <h2 id={id} className="px-3 pb-1 text-caption text-muted-foreground">
      {children}
    </h2>
  );
}

const ROW_LINK =
  'flex min-h-16 items-center gap-3 rounded-xl px-3 py-3 transition-colors duration-150 hover:bg-accent active:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function Body(self: BodyProps) {
  const pluginsId = useId();
  const computersId = useId();
  const { account } = self.model;
  if (self.model.heard && account === null) return <SignedOut />;
  if (account === null || (!account.listed && account.problem === null))
    return <Loading />;
  const computers = computersListed(self);
  return (
    <div className="flex flex-col gap-8 pt-2">
      <h1 className="sr-only">Connect</h1>
      {account.problem !== null && (
        <p role="alert" className="px-3 text-body text-destructive">
          Couldn’t load your Computers: {account.problem}
        </p>
      )}
      {account.listed && computers.length === 0 && <NoComputer />}
      {computers.length > 0 && (
        <section aria-labelledby={pluginsId} className="-mx-3 flex flex-col">
          <Heading id={pluginsId}>Plugins</Heading>
          <ul className="flex flex-col gap-1">
            {pluginsListed(self).map((plugin) => (
              <li key={plugin.name}>
                <Router.Link
                  to={router.Plugin({ name: plugin.name })}
                  className={ROW_LINK}
                >
                  <PluginIcon name={plugin.name} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-label capitalize">{plugin.name}</span>
                    {plugin.on.length === 0 ? (
                      <span className="truncate text-caption text-muted-foreground">
                        No Instances · tap to add one
                      </span>
                    ) : plugin.on.length === 1 ? (
                      <StatusLine status={plugin.on[0]?.status} />
                    ) : (
                      <span className="text-caption text-muted-foreground tabular-nums">
                        {plugin.on.length} Instances
                      </span>
                    )}
                  </span>
                  <ChevronRightIcon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Router.Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {computers.length > 0 && (
        <section aria-labelledby={computersId} className="-mx-3 flex flex-col">
          <Heading id={computersId}>Computers</Heading>
          <ul className="flex flex-col gap-1">
            {computers.map((computer) => (
              <li key={computer.id}>
                <Router.Link
                  to={router.Computers.Computer({ id: computer.id })}
                  className={ROW_LINK}
                >
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
                  >
                    <LaptopIcon className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-label">
                        {computer.name}
                      </span>
                      {computer.outdated && (
                        <Badge variant="outline">Outdated</Badge>
                      )}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3">
                      <OnlineLine
                        online={computer.online}
                        seen={computer.seen}
                      />
                      <span className="text-caption text-muted-foreground tabular-nums">
                        {computer.instances}
                      </span>
                    </span>
                  </span>
                  <ChevronRightIcon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Router.Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
