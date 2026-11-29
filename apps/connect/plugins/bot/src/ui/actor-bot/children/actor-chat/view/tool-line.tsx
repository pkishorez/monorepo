import { ChevronRightIcon, CircleAlertIcon, WrenchIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import type { Tool } from '../logic/shared/index.ts';

function Shown({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <pre className="max-h-48 overflow-auto rounded-md bg-muted px-2.5 py-2 font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap">
        {text}
      </pre>
    </div>
  );
}

export function ToolLine({ tool, line }: { tool: Tool; line: string }) {
  return (
    <details className="group/tool -mx-2 max-w-prose">
      <summary className="flex min-h-11 w-fit max-w-full cursor-pointer touch-manipulation list-none items-center gap-2 rounded-md px-2 text-xs text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-8 [&::-webkit-details-marker]:hidden">
        {tool.failed ? (
          <CircleAlertIcon aria-hidden className="size-3.5 text-destructive" />
        ) : tool.output === null ? (
          <Spinner aria-hidden className="size-3.5" />
        ) : (
          <WrenchIcon aria-hidden className="size-3.5" />
        )}
        <span className="min-w-0 truncate">{line}</span>
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 shrink-0 transition-transform duration-150 group-open/tool:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <div className="flex flex-col gap-2 px-2 pt-1 pb-2">
        <Shown label="Input" text={tool.input} />
        {tool.output !== null && (
          <Shown label={tool.failed ? 'Error' : 'Output'} text={tool.output} />
        )}
      </div>
    </details>
  );
}
