import { useId, type ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { cn } from '@kestack/web-platform/ui/foundations';
import { SlidersHorizontalIcon } from 'lucide-react';

export const settingsTrigger = cn(
  'flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 outline-none',
  'hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-open:bg-muted max-sm:size-11',
);

export function SettingsIcon() {
  return <SlidersHorizontalIcon className="size-4" />;
}

export function SettingsSheet({
  title,
  icon,
  typed = false,
  children,
}: {
  title: string;
  icon?: ReactNode;
  typed?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog phone={typed ? 'top' : 'drawer'}>
      <DialogTrigger
        aria-label={title}
        title={title}
        className={settingsTrigger}
      >
        {icon ?? <SettingsIcon />}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <div className="-mx-3 flex flex-col">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

export function SettingRow({
  label,
  hint,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 rounded-lg px-3 py-1.5">
      <span className="flex min-w-0 flex-col">
        <span className="text-sm">{label}</span>
        {hint === undefined ? null : (
          <span className="truncate text-xs text-muted-foreground">{hint}</span>
        )}
      </span>
      {children}
    </div>
  );
}

export function SettingSwitch({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-12 items-center justify-between gap-4 rounded-lg px-3 py-1.5 transition-colors duration-150 select-none',
        disabled ? 'opacity-50' : 'cursor-pointer active:bg-muted/70',
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-sm">{label}</span>
        {hint === undefined ? null : (
          <span className="truncate text-xs text-muted-foreground">{hint}</span>
        )}
      </span>
      <Switch
        id={id}
        checked={checked}
        {...(disabled === undefined ? {} : { disabled })}
        onCheckedChange={onChange}
      />
    </label>
  );
}

export function Segments<Value extends string>({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: Value;
  choices: ReadonlyArray<{ readonly value: Value; readonly label: string }>;
  onChange: (value: Value) => void;
}) {
  return (
    <SegmentedControl<Value>
      size="sm"
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      {choices.map((choice) => (
        <SegmentedControlItem key={choice.value} value={choice.value}>
          {choice.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
