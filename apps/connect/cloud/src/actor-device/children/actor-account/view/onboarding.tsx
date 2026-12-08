import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Frame } from '../../../view/shared/index.ts';

const COMMAND = 'npx @kestack/connect serve';

export function Onboarding() {
  return (
    <Frame logo="busy">
      <div className="flex flex-col gap-1">
        <h2 className="text-body font-semibold">Connect your first Computer</h2>
        <p className="text-body text-pretty text-muted-foreground">
          Run this on the computer you want to reach from anywhere, then sign in
          with this account.
        </p>
      </div>
      <div className="flex items-center gap-2 rounded-md border py-1 pr-1 pl-3">
        <code className="min-w-0 flex-1 truncate font-mono text-body">
          {COMMAND}
        </code>
        <CopyButton text={COMMAND} label="Copy the command" />
      </div>
      <p role="status" className="text-body text-muted-foreground">
        Waiting for it to connect…
      </p>
    </Frame>
  );
}
