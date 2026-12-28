import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';

const NONE = '';

export function Choice<T extends string>({
  isOpen,
  title,
  line,
  chosen,
  options,
  onClose,
  onChoose,
}: {
  readonly isOpen: boolean;
  readonly title: string;
  readonly line: string;
  readonly chosen: T | null;
  readonly options: ReadonlyArray<{
    readonly value: T | null;
    readonly name: string;
  }>;
  readonly onClose: () => void;
  readonly onChoose: (value: T | null) => void;
}) {
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>{title}</DrawerTitle>
        <DrawerDescription>{line}</DrawerDescription>
        <RadioGroup
          aria-label={title}
          className="gap-0 py-2 pointer-fine:gap-0"
          value={chosen ?? NONE}
          onValueChange={(picked) => {
            const option = options.find(
              ({ value }) => (value ?? NONE) === picked,
            );
            if (option !== undefined) onChoose(option.value);
          }}
        >
          {options.map(({ value, name }) => (
            <label
              key={value ?? NONE}
              className="flex min-h-11 cursor-pointer items-center gap-3 text-control select-none"
            >
              <Radio value={value ?? NONE} />
              {name}
            </label>
          ))}
        </RadioGroup>
        <DrawerActions>
          <DrawerClose render={<Button />}>Done</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
