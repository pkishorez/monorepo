import type { ReactNode } from 'react';
import { CheckIcon } from 'lucide-react';
import { Radio } from '@kestack/web-platform/ui/components/radio-group';
import { cn } from '@kestack/web-platform/ui/foundations';

const CARD_CLASS =
  'shrink-0 gap-0 overflow-hidden rounded-card bg-foreground/5 pointer-fine:gap-0';

const ROW_CLASS =
  "relative flex min-h-12.5 w-full items-center gap-3 px-4 text-control not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:border-t-(length:--hairline) not-first:before:border-border not-first:before:content-[''] pointer-fine:min-h-11";

const PICKED_CLASS =
  'group/option transition-colors duration-150 ease-out has-data-checked:font-medium has-data-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring has-data-pressed:bg-foreground/5 pointer-fine:hover:bg-foreground/4';

const OVER_ROW_CLASS =
  'absolute inset-0 size-full rounded-none opacity-0 data-disabled:opacity-0 pointer-fine:size-full';

export { CARD_CLASS, ROW_CLASS };

export function OptionRow({
  value,
  label,
  isOff = false,
  className,
  children,
}: {
  readonly value: string;
  readonly label: string;
  readonly isOff?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={cn(ROW_CLASS, PICKED_CLASS, className)}>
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
    </div>
  );
}
