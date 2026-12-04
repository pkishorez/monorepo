const DOT = {
  syncing: 'bg-positive',
  local: 'bg-muted-foreground',
} as const;

function Status({ active }: { readonly active: boolean }) {
  const tone = active ? 'syncing' : 'local';
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <span
        aria-hidden
        className={`size-1.5 shrink-0 rounded-full ${DOT[tone]}`}
      />
      {active ? 'Syncing' : 'On this device only'}
    </span>
  );
}

export function AccountsList({
  accounts,
  active,
  shown,
  show,
  className = '',
}: {
  readonly accounts: ReadonlyArray<{
    readonly id: string;
    readonly email: string;
  }>;
  readonly active: string;
  readonly shown: string;
  readonly show: (account: string) => void;
  readonly className?: string;
}) {
  return (
    <aside
      aria-labelledby="replica-accounts"
      className={`min-w-0 space-y-3 ${className}`}
    >
      <div className="space-y-1">
        <h2
          id="replica-accounts"
          className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
        >
          Accounts
        </h2>
        <p className="max-w-[48ch] text-sm text-pretty text-muted-foreground">
          The active account syncs. Others read from this device. One nothing
          reads stops after 8 seconds.
        </p>
      </div>
      <ul className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-col md:overflow-visible md:px-0">
        {accounts.map(({ id, email }) => (
          <li key={id} className="shrink-0 snap-start md:shrink">
            <button
              type="button"
              aria-pressed={id === shown}
              onClick={() => show(id)}
              className="flex min-h-11 w-56 touch-manipulation flex-col items-start gap-1 rounded-lg border border-border bg-card px-3 py-2.5 text-left transition-[border-color,background-color] duration-150 hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-muted aria-pressed:border-foreground/60 aria-pressed:bg-muted/60 motion-reduce:transition-none md:w-full"
            >
              <span className="flex w-full items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {email}
                </span>
                {id === active && (
                  <span className="shrink-0 rounded-sm bg-foreground px-1.5 py-px text-[0.6875rem] font-medium text-background">
                    Active
                  </span>
                )}
              </span>
              <Status active={id === active} />
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
