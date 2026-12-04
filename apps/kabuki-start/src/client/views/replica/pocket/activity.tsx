import { useContext } from 'react';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import { XIcon } from 'lucide-react';
import {
  type EntryRow,
  rowsOf,
  type Rows,
} from '../../../../shared/pages/index.ts';
import { LedgerContext, money, signed } from './ledger.ts';
import { Refusal } from './refusal.tsx';

const LATEST = 8;

const KIND = {
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  transfer: 'Moved',
} as const;

function Heading() {
  return (
    <h3
      id="replica-activity"
      className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
    >
      Activity
    </h3>
  );
}

/** No wallet watched: no entries sync, and none show. */
export function Unwatched() {
  return (
    <section aria-labelledby="replica-activity" className="space-y-2">
      <Heading />
      <p className="max-w-[48ch] text-sm text-pretty text-muted-foreground">
        Turn on Sync entries on a wallet to open its Window: its entries sync
        and show here.
      </p>
    </section>
  );
}

const latest = (rows: ReadonlyArray<EntryRow>) =>
  rows
    .filter(
      (entry) =>
        entry.kind !== 'transfer' ||
        entry.amount < 0 ||
        !rows.some(
          (side) => side.transferId === entry.transferId && side.amount < 0,
        ),
    )
    .slice(0, LATEST);

function Waiting({ children }: { readonly children: string }) {
  return (
    <section aria-labelledby="replica-activity" className="space-y-2">
      <Heading />
      <p
        aria-busy
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner /> {children}
      </p>
    </section>
  );
}

export function Activity({
  read,
  account,
  wallets,
}: {
  readonly read: Rows<EntryRow>;
  readonly account: string;
  readonly wallets: number;
}) {
  const { writes, refusedAt, nameOf } = useContext(LedgerContext);
  const rows = rowsOf(read).filter((row) => row.userId === account);
  if (
    read.status === 'initial' ||
    (read.status === 'changing' && rows.length === 0)
  )
    return <Waiting>Opening from this device…</Waiting>;
  if (read.value._tag === 'Pending')
    return writes ? (
      <Waiting>Syncing entries…</Waiting>
    ) : (
      <section aria-labelledby="replica-activity" className="space-y-2">
        <Heading />
        <p className="text-sm text-muted-foreground">
          Not kept on this device yet.
        </p>
      </section>
    );
  const entries = latest(rows);
  const changing = read.status === 'changing';
  return (
    <section
      aria-labelledby="replica-activity"
      aria-busy={changing || undefined}
      className={`space-y-2 transition-opacity duration-150 motion-reduce:transition-none ${changing ? 'opacity-55' : ''}`}
    >
      <Heading />
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {wallets === 1
            ? 'Nothing in this wallet yet.'
            : 'Nothing in these wallets yet.'}{' '}
          Every change shows here.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {entries.map((entry) => {
            const pending = entry.$hasPendingWrites;
            const to =
              entry.kind === 'transfer' &&
              entry.transferId !== null &&
              entry.amount < 0
                ? rows.find(
                    (row) =>
                      row.transferId === entry.transferId && row.amount > 0,
                  )?.walletId
                : undefined;
            return (
              <li
                key={entry.id}
                data-pending={pending ? '' : undefined}
                className="flex min-h-11 items-center gap-3 py-1.5 text-sm transition-opacity duration-150 data-pending:opacity-55 motion-reduce:transition-none"
              >
                <span className="w-20 shrink-0 font-medium">
                  {KIND[entry.kind]}
                </span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  {nameOf(entry.walletId)}
                  {to !== undefined && ` → ${nameOf(to)}`}
                  {pending && <span className="ml-2 text-xs">saving…</span>}
                </span>
                <span
                  className={`shrink-0 tabular-nums ${entry.kind === 'deposit' ? 'text-positive' : ''}`}
                >
                  {entry.kind === 'transfer' && entry.amount < 0
                    ? money(-entry.amount)
                    : signed(entry.amount)}
                </span>
                {writes && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="-mr-1 touch-manipulation text-muted-foreground pointer-coarse:size-11"
                    aria-label={`Delete ${KIND[entry.kind].toLowerCase()} ${signed(entry.amount)} in ${nameOf(entry.walletId)}`}
                    onClick={() => writes.remove(entry.id)}
                  >
                    <XIcon />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {read.value._tag === 'Failure' && (
        <p role="alert" className="text-sm text-destructive">
          Not syncing: {read.value.error.message}
        </p>
      )}
      <Refusal reason={refusedAt('activity')} />
    </section>
  );
}
