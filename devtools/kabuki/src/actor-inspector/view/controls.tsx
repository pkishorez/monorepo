import { useId } from 'react';
import type { Ref } from 'react';
import { GitBranchIcon, PanelRightOpenIcon, Settings2Icon } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { cn } from '@kestack/web-platform/ui/foundations';

const PILL =
  'flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none touch:h-11';

export function Fork({ onFork }: { readonly onFork: () => void }) {
  return (
    <button
      type="button"
      title="Carry the app on from this Step: every Step after it is dropped"
      onClick={onFork}
      className={cn(
        PILL,
        'border-border text-muted-foreground hover:text-foreground',
      )}
    >
      <GitBranchIcon aria-hidden className="size-3.5" />
      Fork here
    </button>
  );
}

function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  readonly label: string;
  readonly hint: string;
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="-mx-2 flex cursor-pointer items-start justify-between gap-4 rounded-md px-2 py-1.5 transition-colors duration-150 hover:bg-muted/60 motion-reduce:transition-none"
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] font-medium">{label}</span>
        <span className="text-xs text-pretty text-muted-foreground">
          {hint}
        </span>
      </span>
      <Switch id={id} checked={on} onCheckedChange={onChange} />
    </label>
  );
}

export function Settings({
  previewing,
  removed,
  compared,
  onPreview,
  onRemoved,
  onCompared,
}: {
  readonly previewing: boolean;
  readonly removed: boolean;
  readonly compared: boolean;
  readonly onPreview: (on: boolean) => void;
  readonly onRemoved: (on: boolean) => void;
  readonly onCompared: (on: boolean) => void;
}) {
  return (
    <Popover modal={false}>
      <PopoverTrigger
        aria-label="Inspector settings"
        className={cn(
          PILL,
          'w-7 justify-center px-0 touch:w-11',
          previewing || removed || compared
            ? 'border-foreground/20 text-foreground'
            : 'border-border text-muted-foreground hover:text-foreground',
        )}
      >
        <Settings2Icon aria-hidden className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Inspector settings"
        className="w-80 gap-1"
      >
        <Toggle
          label="Preview in the app"
          hint="The app itself draws the Step you pick. It keeps its History; Sends wait until you turn this off."
          on={previewing}
          onChange={onPreview}
        />
        <Toggle
          label="Show what was removed"
          hint="Instances, Workers and fields a Step stopped or dropped, struck through in red."
          on={removed}
          onChange={onRemoved}
        />
        <Toggle
          label="Show what changed values were"
          hint="Every changed row shows its old value under the new one. Off, a row shows only the new value, and clicking it shows the old."
          on={compared}
          onChange={onCompared}
        />
      </PopoverContent>
    </Popover>
  );
}

export function Beside({
  label,
  opener,
  onOpen,
}: {
  readonly label: string;
  readonly opener: Ref<HTMLButtonElement>;
  readonly onOpen: () => void;
}) {
  return (
    <button
      ref={opener}
      type="button"
      onClick={onOpen}
      className={cn(
        PILL,
        'border-border text-muted-foreground hover:text-foreground @3xl:hidden',
      )}
    >
      <PanelRightOpenIcon aria-hidden className="size-3.5" />
      {label}
    </button>
  );
}
