import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { ConnectCommand } from '../../../view/shared/index.ts';

export function Empty({ email }: { readonly email: string }) {
  return (
    <div className="flex flex-col gap-6 pt-6">
      <div className="flex flex-col gap-3">
        <h2 className="text-title text-balance">Connect your first Computer</h2>
        <p className="text-body text-pretty text-muted-foreground">
          Run this in a terminal on the computer you want to reach from
          anywhere. It needs Node. When it asks, sign in as{' '}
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
    </div>
  );
}
