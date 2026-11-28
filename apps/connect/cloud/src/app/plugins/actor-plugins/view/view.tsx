import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';
import {
  NoComputer,
  SignedOut,
  StatusLine,
} from '../../../view/shared/index.ts';
import { pluginsListed } from '../logic/shared/index.ts';
import type { PluginsShape } from '../logic/shared/index.ts';
import { PluginIcon } from './plugin-icon.tsx';

type BodyProps = ViewPropsOf<typeof PluginsShape>;

export function Body(self: BodyProps) {
  const { account } = self.model;
  if (self.model.heard && account === null) return <SignedOut />;
  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Plugins</h1>
      {account?.problem != null && (
        <p role="alert" className="text-sm text-destructive">
          Couldn’t load your Computers: {account.problem}
        </p>
      )}
      {account?.listed === true && account.computers.length === 0 && (
        <NoComputer />
      )}
      <ul className="flex flex-col gap-3">
        {pluginsListed(self).map((plugin) => (
          <li
            key={plugin.name}
            className="group relative flex items-start gap-4 rounded-xl border border-border bg-card p-4 transition-colors duration-150 has-[a:hover]:bg-muted/50 sm:items-center"
          >
            <PluginIcon name={plugin.name} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 className="font-medium">
                <Router.Link
                  to={router.Plugin({ name: plugin.name })}
                  className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
                >
                  {plugin.name}
                </Router.Link>
              </h2>
              <p className="text-sm text-muted-foreground">{plugin.about}</p>
              <p className="text-sm">
                {plugin.on.length === 0 ? (
                  <span className="text-muted-foreground">
                    Not on any Computer yet
                  </span>
                ) : plugin.on.length === 1 ? (
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="text-muted-foreground">
                      {plugin.on[0]?.name}
                    </span>
                    <StatusLine status={plugin.on[0]?.status} />
                  </span>
                ) : (
                  <span className="text-muted-foreground tabular-nums">
                    On {plugin.on.length} Computers
                  </span>
                )}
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
