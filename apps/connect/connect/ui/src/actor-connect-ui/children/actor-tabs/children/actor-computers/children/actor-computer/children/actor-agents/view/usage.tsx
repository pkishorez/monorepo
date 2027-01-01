import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Progress } from '@kestack/web-platform/ui/components/progress';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import { extraLine, usageRows } from '../../../../../../../shared/index.ts';
import { useNow } from '../../../../../../../view/shared/index.ts';

export function Usage({ usage }: Pick<AgentSeen, 'usage'>) {
  const now = useNow();
  const rows = usageRows(usage, now);
  const extra = extraLine(usage);
  if (rows.length === 0 && extra === null) return null;
  return (
    <ListSection title="Usage">
      <List card aria-label="Usage">
        {rows.map(({ name, left, line, full }) => (
          <ListItem key={name}>
            <div className="flex flex-col gap-2 px-(--gutter) py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-control font-medium">{name}</span>
                <span className="text-label tabular-nums">{line}</span>
              </div>
              <Progress label={`${name}, left`} value={left} />
              {full !== null && (
                <span className="text-caption text-muted-foreground">
                  {full}
                </span>
              )}
            </div>
          </ListItem>
        ))}
        {extra !== null && (
          <ListItem>
            <div className={rowClass({ lines: 2, press: false })}>
              <ListText>
                <ListTitle>Extra usage</ListTitle>
                <ListCaption>Paid, once the plan is used up</ListCaption>
              </ListText>
              <span className="shrink-0 text-label tabular-nums text-muted-foreground">
                {extra}
              </span>
            </div>
          </ListItem>
        )}
      </List>
    </ListSection>
  );
}
