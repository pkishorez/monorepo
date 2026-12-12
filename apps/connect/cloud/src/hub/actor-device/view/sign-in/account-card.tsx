import { ChevronRight } from 'lucide-react';
import type { Who } from '../../logic/shared/index.ts';

function Face({ account }: { readonly account: Who }) {
  return account.image ? (
    <img
      src={account.image}
      alt=""
      referrerPolicy="no-referrer"
      className="size-10 shrink-0 rounded-full object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
    />
  ) : (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-label text-muted-foreground"
    >
      {(account.name.trim() || account.email).charAt(0).toUpperCase()}
    </span>
  );
}

export function AccountCard({
  account,
  disabled,
  busy,
  onChoose,
}: {
  readonly account: Who;
  readonly disabled: boolean;
  readonly busy: boolean;
  readonly onChoose: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-busy={busy || undefined}
      aria-label={`Continue as ${account.name || account.email}`}
      onClick={onChoose}
      className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left transition-[background-color,scale] duration-150 ease-out hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none"
    >
      <Face account={account} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label">
          {account.name || account.email}
        </span>
        <span className="block truncate text-caption text-muted-foreground">
          {account.email}
        </span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
    </button>
  );
}
