import type { ReactElement, ReactNode } from 'react';
import { CheckIcon } from 'lucide-react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@kestack/web-platform/ui/components/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';

export function Picker({
  trigger,
  label,
  items,
  placeholder,
  onPick,
}: {
  readonly trigger: ReactElement;
  readonly label: ReactNode;
  readonly placeholder: string;
  readonly items: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly hint: string;
    readonly checked: boolean;
  }>;
  readonly onPick?: (id: string) => void;
}) {
  return (
    <Popover modal={false}>
      <PopoverTrigger render={trigger}>{label}</PopoverTrigger>
      <PopoverContent align="start" aria-label={placeholder}>
        <Command>
          <CommandInput aria-label={placeholder} placeholder={placeholder} />
          <CommandEmpty>Nothing matches.</CommandEmpty>
          <CommandList>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.id}
                  value={item.id}
                  label={`${item.name} ${item.hint}`}
                  onSelect={() => onPick?.(item.id)}
                >
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {item.hint}
                  </span>
                  {item.checked && <CheckIcon aria-hidden="true" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
