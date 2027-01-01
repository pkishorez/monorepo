import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen } from '../../../../../../replica/index.ts';
import { AccountMark } from '../../../view/shared/index.ts';

export function Choices({
  isShown,
  agent,
  model,
  modelLabel,
  onModel,
}: {
  readonly isShown: boolean;
  readonly agent: AgentSeen | null;
  readonly model: string;
  readonly modelLabel: string;
  readonly onModel: () => void;
}) {
  return (
    <Button
      type="button"
      variant="quiet"
      className="h-12 max-w-48 min-w-11 shrink rounded-full px-2 text-label font-normal text-muted-foreground"
      aria-label={modelLabel}
      data-opens={isShown ? 'model' : undefined}
      onClick={onModel}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {agent !== null && (
          <AccountMark
            provider={agent.provider}
            name={agent.name}
            size="bare"
          />
        )}
        <span
          className={cn(
            'truncate text-foreground',
            agent !== null && '@max-[16rem]/bar:hidden',
          )}
        >
          {model}
        </span>
      </span>
    </Button>
  );
}
