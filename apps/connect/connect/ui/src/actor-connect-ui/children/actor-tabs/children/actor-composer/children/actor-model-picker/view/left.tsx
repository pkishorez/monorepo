import { Progress } from '@kestack/web-platform/ui/components/progress';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import { usageRows } from '../../../../../shared/index.ts';
import { useNow } from '../../../../../view/shared/index.ts';

export function Left({ agent }: { readonly agent: AgentSeen }) {
  const rows = usageRows(agent.usage, useNow());
  if (rows.length === 0) return null;
  return (
    <ul
      aria-label={`What is left of ${agent.name}`}
      className="grid auto-cols-fr grid-flow-col gap-4 pt-2 pb-3"
    >
      {rows.map(({ name, left, line, full }) => (
        <li key={name} className="flex min-w-0 flex-col gap-1.5">
          <span className="flex items-baseline justify-between gap-2 text-caption">
            <span className="truncate text-muted-foreground">{name}</span>
            <span className="shrink-0 tabular-nums">{line}</span>
          </span>
          <Progress label={`${name}, left`} value={left} />
          {full !== null && (
            <span className="text-caption text-muted-foreground tabular-nums">
              {full}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
