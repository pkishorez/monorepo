import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import type { Handle } from '@kestack/kabuki/react/types';
import {
  Pages,
  rowsOf,
  syncOf,
  type Sync,
  watchedBy,
} from '../../../../shared/pages/index.ts';

const STATUS = {
  Reading: {
    dot: 'bg-muted-foreground motion-safe:animate-pulse',
    text: 'Opening',
  },
  UpToDate: { dot: 'bg-positive', text: 'Up to date' },
  CatchingUp: {
    dot: 'bg-positive motion-safe:animate-pulse',
    text: 'Catching up',
  },
  Opening: {
    dot: 'bg-muted-foreground motion-safe:animate-pulse',
    text: 'First sync',
  },
  Local: { dot: 'bg-muted-foreground', text: 'On this device' },
  Absent: { dot: 'border border-muted-foreground', text: 'Not on this device' },
  Failing: { dot: 'bg-destructive', text: 'Failing' },
} as const;

const label = 'text-xs text-muted-foreground';

function Status({ sync }: { readonly sync: Sync }) {
  return (
    <span
      title={sync._tag === 'Failing' ? sync.problem : undefined}
      className={`flex shrink-0 items-center gap-1.5 ${label} ${sync._tag === 'Failing' ? 'text-destructive' : ''}`}
    >
      <span
        aria-hidden
        className={`size-1.5 shrink-0 rounded-full ${STATUS[sync._tag].dot}`}
      />
      {STATUS[sync._tag].text}
    </span>
  );
}

function Collection({
  name,
  scope,
  sync,
  children,
}: {
  readonly name: string;
  readonly scope: string;
  readonly sync: Sync | null;
  readonly children?: ReactNode;
}) {
  return (
    <li className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">
          {name}
          <span className="font-normal text-muted-foreground"> · {scope}</span>
        </span>
        {sync && <Status sync={sync} />}
      </div>
      {children}
    </li>
  );
}

const Reads = View.make(Pages.PocketLive, ({ model, props, data }) => {
  const gate = props.writable;
  const names = new Map(
    data.wallets.status === 'ready'
      ? rowsOf(data.wallets).map((wallet) => [wallet.id, wallet.name])
      : [],
  );
  const watched = watchedBy(model, props.account);
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3">
      <p className={label}>{gate ? 'Gate open' : 'Gate closed'}</p>
      <ul className="space-y-3">
        <Collection
          name="Wallets"
          scope="all"
          sync={syncOf(data.wallets, gate)}
        />
        <Collection
          name="Entries"
          scope="by wallet"
          sync={watched.length > 0 ? syncOf(data.entries, gate) : null}
        >
          {watched.length === 0 ? (
            <p className={`pl-3 ${label}`}>No Window open</p>
          ) : (
            <ul className="space-y-2 border-l border-border pl-3">
              {watched.map((id) => (
                <li key={id} className="min-w-0 truncate text-sm">
                  {names.get(id) ?? `Wallet …${id.slice(-4)}`}
                </li>
              ))}
            </ul>
          )}
        </Collection>
      </ul>
    </div>
  );
});

export function SyncPanel({
  pocket,
}: {
  readonly pocket: Handle<typeof Pages.PocketLive>;
}) {
  return (
    <section aria-labelledby="replica-sync" className="min-w-0 space-y-3">
      <div className="space-y-1">
        <h2
          id="replica-sync"
          className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
        >
          Sync
        </h2>
        <p className="max-w-[48ch] text-sm text-pretty text-muted-foreground">
          A wallet's entries sync while its Window is open. Turned off, it
          closes 8 seconds later; its entries stay.
        </p>
      </div>
      <Reads instance={pocket} />
    </section>
  );
}
