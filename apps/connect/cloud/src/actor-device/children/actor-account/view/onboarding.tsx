import type { ReactNode } from 'react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { ConnectCommand } from './shared/index.ts';
import { Screen } from './screen.tsx';

export function Onboarding({
  email,
  menus,
}: {
  readonly email: string;
  readonly menus: ReactNode;
}) {
  return (
    <Screen logo="busy" end={menus}>
      <div className="flex flex-col gap-3">
        <h1 className="text-title text-balance">Connect your first Computer</h1>
        <p className="text-body text-pretty text-muted-foreground">
          Run this in a terminal on the computer you want to reach from
          anywhere. When it asks, sign in as{' '}
          <span className="font-medium text-foreground">{email}</span>.
        </p>
      </div>
      <ConnectCommand />
      <p
        role="status"
        className="flex items-center gap-2.5 text-label text-muted-foreground"
      >
        <StatusDot tone="busy" />
        Waiting for your Computer…
      </p>
    </Screen>
  );
}
