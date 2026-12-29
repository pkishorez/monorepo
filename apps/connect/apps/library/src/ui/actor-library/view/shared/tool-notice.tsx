import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import type { ToolSeen } from '../../../../server/rpc/library/contract/index.ts';

export function ToolNotice({
  name,
  seen: { tool, state, checking, fix },
  onCheck,
}: {
  readonly name: string;
  readonly seen: ToolSeen;
  readonly onCheck: () => void;
}) {
  return (
    <section
      aria-label={tool}
      className="flex flex-col gap-3 rounded-card bg-card p-4 ring-(length:--hairline) ring-border"
    >
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-control font-medium">
          <StatusDot tone="waiting" />
          {state === 'SignedOut'
            ? `${tool} is signed out on ${name}`
            : `${name} needs ${tool}`}
        </h2>
        <p className="text-label font-normal text-pretty text-muted-foreground">
          {fix?.text}{' '}
          {state === 'SignedOut'
            ? 'Then check again.'
            : 'Your videos then go on by themselves.'}
        </p>
      </div>
      {fix !== null && fix.command !== null && (
        <div className="flex items-center gap-2 rounded-inset bg-muted py-1 pr-1 pl-3">
          <code className="min-w-0 flex-1 overflow-x-auto font-mono text-label whitespace-nowrap">
            {fix.command}
          </code>
          <CopyButton
            text={fix.command}
            label="Copy the command"
            variant="ghost"
            size="icon"
          />
        </div>
      )}
      <Button
        variant="secondary"
        className="self-start"
        disabled={checking}
        onClick={onCheck}
      >
        {checking ? 'Checking…' : 'Check again'}
      </Button>
    </section>
  );
}
