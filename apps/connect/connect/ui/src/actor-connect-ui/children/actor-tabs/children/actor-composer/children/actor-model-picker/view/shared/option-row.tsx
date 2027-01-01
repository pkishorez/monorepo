import type { ReactNode } from 'react';
import { CheckIcon } from 'lucide-react';
import { ListItem, rowClass } from '@kestack/web-platform/ui/blocks/list';
import { Radio } from '@kestack/web-platform/ui/components/radio-group';
import { cn } from '@kestack/web-platform/ui/foundations';

const PICKED_CLASS =
  'group/option has-data-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring';

const OVER_ROW_CLASS =
  'absolute inset-0 size-full rounded-none opacity-0 data-disabled:opacity-0 pointer-fine:size-full';

export function OptionRow({
  value,
  label,
  name,
  caption,
  isOff = false,
  lead,
  end,
}: {
  readonly value: string;
  readonly label: string;
  readonly name: string;
  readonly caption?: string;
  readonly isOff?: boolean;
  readonly lead?: ReactNode;
  readonly end: ReactNode;
}) {
  return (
    <ListItem divider="none">
      <div
        className={cn(
          rowClass({ lines: caption === undefined ? 1 : 2 }),
          PICKED_CLASS,
        )}
      >
        {lead}
        <span
          aria-hidden
          className="flex min-w-0 flex-1 items-center gap-2 text-control"
        >
          <span className="flex min-w-0 flex-col">
            <span className="truncate">{name}</span>
            {caption !== undefined && (
              <span className="truncate text-caption font-normal text-muted-foreground">
                {caption}
              </span>
            )}
          </span>
          <CheckIcon className="size-5 shrink-0 scale-50 opacity-0 transition-[opacity,scale] duration-150 ease-out group-has-data-checked/option:scale-100 group-has-data-checked/option:opacity-100 motion-reduce:scale-100" />
        </span>
        <Radio
          value={value}
          aria-label={label}
          disabled={isOff}
          className={OVER_ROW_CLASS}
        />
        {end}
      </div>
    </ListItem>
  );
}
