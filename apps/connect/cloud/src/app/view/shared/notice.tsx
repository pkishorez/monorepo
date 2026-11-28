import type { ReactNode } from 'react';

export function Notice({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
      {children}
    </div>
  );
}

export function SignedOut() {
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold tracking-tight">Connect</h1>
      <p className="max-w-prose text-sm text-muted-foreground">
        Reach your own Computers from any device, and use the Plugins they run.
        Sign in to start.
      </p>
    </section>
  );
}

export function NoComputer() {
  return (
    <Notice>
      <p className="font-medium text-foreground">
        You haven’t connected a Computer yet
      </p>
      <p>
        On the Computer you want to reach, run <code>npx ke-connect</code> and
        sign in as you. It shows up here a few seconds later.
      </p>
    </Notice>
  );
}
