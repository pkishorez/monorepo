import type { ReactNode } from 'react';
import { CheckIcon } from 'lucide-react';
import { Radio } from '@kestack/web-platform/ui/components/radio-group';
import { cn } from '@kestack/web-platform/ui/foundations';
import { CARD_ROW_CLASS } from '../../../../../view/shared/index.ts';

const PICKED_CLASS =
  'group/option transition-colors duration-150 ease-out has-data-checked:font-medium has-data-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring has-data-pressed:bg-foreground/5 pointer-fine:hover:bg-foreground/4';

const OVER_ROW_CLASS =
  'absolute inset-0 size-full rounded-none opacity-0 data-disabled:opacity-0 pointer-fine:size-full';

export function OptionRow({
  value,
  label,
  isOff = false,
  className,
  end,
  children,
}: {
  readonly value: string;
  readonly label: string;
  readonly isOff?: boolean;
  readonly className?: string;
  readonly end?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className={cn(CARD_ROW_CLASS, PICKED_CLASS, className)}>
      <div aria-hidden className="flex min-w-0 flex-1 items-center gap-3">
        {children}
      </div>
      <CheckIcon
        aria-hidden
        className="size-5 shrink-0 scale-50 opacity-0 transition-[opacity,scale] duration-150 ease-out group-has-data-checked/option:scale-100 group-has-data-checked/option:opacity-100 motion-reduce:scale-100"
      />
      <Radio
        value={value}
        aria-label={label}
        disabled={isOff}
        className={OVER_ROW_CLASS}
      />
      {end}
    </div>
  );
}
