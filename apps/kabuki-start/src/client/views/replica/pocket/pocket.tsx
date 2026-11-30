import { View } from '@kestack/kabuki/react';
import { Pages, rowsOf, watchedBy } from '../../../../shared/pages/index.ts';
import { Activity, Unwatched } from './activity.tsx';
import { LedgerContext, newId } from './ledger.ts';
import { WalletsList } from './wallets.tsx';

export const PocketView = View.make(
  Pages.PocketLive,
  ({ root, model, props, data, send }) => {
    const wallets = data.wallets.status === 'ready' ? rowsOf(data.wallets) : [];
    const watching = watchedBy(model, props.account);
    const refusedAt = (at: string) =>
      model.refused.find(
        (each) => each.account === props.account && each.at === at,
      )?.reason ?? null;
    return (
      <div {...root} className="space-y-8">
        <LedgerContext.Provider
          value={{
            refusedAt,
            watching,
            watch: (wallet) => send({ _tag: 'Watch', wallet }),
            nameOf: (id) =>
              wallets.find((wallet) => wallet.id === id)?.name ?? 'a wallet',
            writes: props.writable
              ? {
                  addWallet: (name) =>
                    send({ _tag: 'AddWallet', id: newId(), name }),
                  change: (wallet, amount) =>
                    send({ _tag: 'Change', id: newId(), wallet, amount }),
                  move: (from, to, amount) =>
                    send({ _tag: 'Move', id: newId(), from, to, amount }),
                  remove: (id) => send({ _tag: 'Remove', id }),
                  elsewhere: (wallet) =>
                    send({ _tag: 'Elsewhere', id: newId(), wallet }),
                }
              : null,
          }}
        >
          <WalletsList read={data.wallets} />
          {wallets.length > 0 &&
            (watching.length > 0 ? (
              <Activity
                read={data.entries}
                account={props.account}
                wallets={watching.length}
              />
            ) : (
              <Unwatched />
            ))}
        </LedgerContext.Provider>
      </div>
    );
  },
);
