import { Check } from 'lucide-react';
import type { Connection, Grant } from '../../pages/api/index.ts';
import { addressOf, ClientMark } from '../shared/frame/client-mark.tsx';
import { Button, Panel, useKept } from '../shared/ui/index.ts';
import { onDay } from '../time.ts';
import { NoteLine } from './note.tsx';

function ConnectionCard({
  connection,
  account,
  disabled,
  onNote,
}: {
  connection: Connection;
  account: string;
  disabled: boolean;
  onNote: (id: string) => void;
}) {
  const api = connection.api ?? account;
  return (
    <li className="rounded-xl px-4 pt-3 pb-1.5 shadow-[0_0_0_1px_var(--color-line)]">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="min-w-0 font-medium break-words">{api}</h3>
        <p className="shrink-0 text-sm text-faint">
          Allowed {onDay(connection.allowedAt)}
        </p>
      </div>
      <ul className="mt-2 flex flex-col gap-1.5 pb-2 text-sm">
        {connection.scopes.map((scope) => (
          <li key={scope.name} className="flex gap-2.5">
            <Check
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-success"
            />
            <span className="min-w-0 break-words">{scope.description}</span>
          </li>
        ))}
      </ul>
      <div className="border-t border-line pt-1 text-sm">
        <NoteLine
          note={connection.note}
          about={api}
          disabled={disabled}
          onAsk={() => onNote(connection.id)}
        />
      </div>
    </li>
  );
}

export function AppPanel({
  grant,
  brand,
  pending,
  focusOnClose,
  onClose,
  onNote,
  onRemove,
}: {
  grant: Grant | undefined;
  brand: string;
  pending: boolean;
  focusOnClose: () => HTMLElement | null | false;
  onClose: () => void;
  onNote: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const shown = useKept(grant);
  if (!shown) return null;
  const { client, connections } = shown;
  return (
    <Panel
      open={grant !== undefined}
      onClose={onClose}
      busy={pending}
      focusOnClose={focusOnClose}
      mark={<ClientMark client={client} size="sm" />}
      title={client.name}
      lead={addressOf(client) ?? undefined}
      action={
        <>
          <p className="text-sm text-muted-fg text-pretty">
            {connections.length > 1
              ? `Removing ${client.name} ends ${connections.length === 2 ? 'both' : `all ${connections.length}`} connections. `
              : ''}
            It stops working within 10 minutes, and has to ask you again.
          </p>
          <Button
            size="lg"
            busy={pending && 'Removing…'}
            onClick={() => onRemove(shown.id)}
          >
            <span className="truncate">Remove {client.name}</span>
          </Button>
        </>
      }
    >
      <ul className="flex flex-col gap-3 p-px">
        {connections.map((connection) => (
          <ConnectionCard
            key={connection.id}
            connection={connection}
            account={`Your ${brand} account`}
            disabled={pending}
            onNote={onNote}
          />
        ))}
      </ul>
    </Panel>
  );
}
