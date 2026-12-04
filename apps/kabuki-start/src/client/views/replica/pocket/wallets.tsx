import { useContext } from 'react';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { ArrowRightIcon, PlusIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import { Switch } from '@kestack/web-platform/ui-deprecated/components/switch';
import {
  nextWalletName,
  rowsOf,
  type Rows,
  type WalletRow,
} from '../../../../shared/pages/index.ts';
import { LedgerContext, money } from './ledger.ts';
import { Refusal } from './refusal.tsx';

const small =
  'touch-manipulation tabular-nums pointer-coarse:h-11 pointer-coarse:px-3';

function Waiting({ children }: { readonly children: string }) {
  return (
    <p
      aria-busy
      className="flex items-center gap-2 text-sm text-muted-foreground"
    >
      <Spinner /> {children}
    </p>
  );
}

const ABSENT =
  'Nothing kept on this device for this account yet. Make it active once and it syncs here.';

export function WalletsList({ read }: { readonly read: Rows<WalletRow> }) {
  const { writes, refusedAt, watching, watch } = useContext(LedgerContext);
  if (read.status !== 'ready')
    return <Waiting>Opening from this device…</Waiting>;
  if (read.value._tag === 'Pending')
    return writes ? (
      <Waiting>Syncing from Pocket…</Waiting>
    ) : (
      <p className="text-sm text-muted-foreground">{ABSENT}</p>
    );
  const problem =
    read.value._tag === 'Failure' ? (
      <p role="alert" className="text-sm text-destructive">
        Not syncing: {read.value.error.message}
      </p>
    ) : null;
  const wallets = rowsOf(read);
  const add = writes && (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant={wallets.length === 0 ? 'default' : 'outline'}
        size="sm"
        className={small}
        onClick={() =>
          writes.addWallet(nextWalletName(wallets.map(({ name }) => name)))
        }
      >
        <PlusIcon /> Wallet
      </Button>
      <Refusal reason={refusedAt('new')} />
    </div>
  );
  if (wallets.length === 0)
    return (
      <div className="space-y-3">
        {problem}
        <p className="text-sm text-muted-foreground">
          {writes ? 'No wallets yet — add one.' : ABSENT}
        </p>
        {add}
      </div>
    );
  return (
    <div className="space-y-3">
      {problem}
      <ul className="space-y-2">
        {wallets.map(({ id, name, balance }, at) => {
          const to =
            wallets.length > 1 ? wallets[(at + 1) % wallets.length] : undefined;
          return (
            <li
              key={id}
              className="space-y-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm text-muted-foreground">
                    {name}
                  </p>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    {money(balance)}
                  </p>
                </div>
                <label className="flex min-h-8 cursor-pointer touch-manipulation items-center gap-2 self-start text-sm text-muted-foreground select-none pointer-coarse:min-h-11">
                  <Switch
                    size="sm"
                    checked={watching.includes(id)}
                    onCheckedChange={() => watch(id)}
                  />
                  Sync entries<span className="sr-only"> of {name}</span>
                </label>
              </div>
              {writes && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className={small}
                    aria-label={`Add $10 to ${name}`}
                    onClick={() => writes.change(id, 1000)}
                  >
                    +$10
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className={small}
                    aria-label={`Take $5 from ${name}`}
                    onClick={() => writes.change(id, -500)}
                  >
                    −$5
                  </Button>
                  {to && (
                    <Button
                      variant="outline"
                      size="sm"
                      className={small}
                      aria-label={`Move $5 from ${name} to ${to.name}`}
                      onClick={() => writes.move(id, to.id, 500)}
                    >
                      Move $5 <ArrowRightIcon aria-hidden /> {to.name}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`${small} text-muted-foreground`}
                    aria-label={`Deposit $1 to ${name} from another device`}
                    onClick={() => writes.elsewhere(id)}
                  >
                    +$1 from elsewhere
                  </Button>
                </div>
              )}
              <Refusal reason={refusedAt(id)} />
            </li>
          );
        })}
      </ul>
      {add}
    </div>
  );
}
