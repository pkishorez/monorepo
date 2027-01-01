import { XIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AboveComposer } from '../../../view/shared/index.ts';

export function Unsent({
  prompts,
  isOff,
  onRetry,
  onDrop,
}: {
  readonly prompts: ReadonlyArray<{
    readonly promptId: string;
    readonly text: string;
    readonly why: string;
  }>;
  readonly isOff: boolean;
  readonly onRetry: (promptId: string) => void;
  readonly onDrop: (promptId: string) => void;
}) {
  return prompts.map(({ promptId, text, why }) => (
    <AboveComposer key={promptId}>
      <div className="flex min-h-14 items-center gap-1 rounded-card bg-card py-2 ring-(length:--hairline) ring-border pr-2 pl-4 text-label">
        <div role="alert" className="min-w-0 flex-1 pr-2">
          <p className="truncate">Not sent: “{text}”</p>
          <p className="text-pretty text-muted-foreground">{why}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={isOff}
          onClick={() => onRetry(promptId)}
        >
          Try again
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Don’t send it"
          onClick={() => onDrop(promptId)}
        >
          <XIcon aria-hidden />
        </Button>
      </div>
    </AboveComposer>
  ));
}
