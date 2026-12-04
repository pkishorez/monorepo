import { ChevronDownIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import {
  HARNESS_NAMES,
  type HarnessCard,
  LEVEL_NAMES,
} from '@kestack/connect-plugin-code/api';
import type { Choice } from '../../../logic/shared/index.ts';
import { Choices } from './choices.tsx';
import { useTouch } from './touch.ts';

export type ModelPickerProps = {
  readonly cards: ReadonlyArray<HarnessCard>;
  readonly choice: Choice;
  readonly onChoice: (choice: Choice) => void;
  readonly harnessLocked?: boolean;
  readonly disabled?: boolean;
};

const lineOf = (cards: ReadonlyArray<HarnessCard>, choice: Choice) => {
  const model =
    cards
      .find((card) => card.harness === choice.harness)
      ?.models.find((each) => each.id === choice.model)?.name ?? choice.model;
  return `${HARNESS_NAMES[choice.harness]} · ${model} · ${LEVEL_NAMES[choice.permission]}`;
};

export function ModelPicker({
  cards,
  choice,
  onChoice,
  harnessLocked = false,
  disabled = false,
}: ModelPickerProps) {
  const touch = useTouch();
  const line = lineOf(cards, choice);
  const trigger = (
    <Button
      type="button"
      variant="quiet"
      size="xs"
      disabled={disabled}
      aria-label={`Harness, model and permission: ${line}`}
      className="min-w-0 shrink"
    />
  );
  const label = (
    <>
      <span className="truncate">{line}</span>
      <ChevronDownIcon aria-hidden />
    </>
  );
  const choices = (
    <Choices
      cards={cards}
      choice={choice}
      onChoice={onChoice}
      harnessLocked={harnessLocked}
    />
  );
  return touch ? (
    <Drawer>
      <DrawerTrigger render={trigger}>{label}</DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Model</DrawerTitle>
        <div className="pt-4">{choices}</div>
      </DrawerContent>
    </Drawer>
  ) : (
    <Popover>
      <PopoverTrigger render={trigger}>{label}</PopoverTrigger>
      <PopoverContent className="w-80">
        <PopoverTitle>Model</PopoverTitle>
        {choices}
      </PopoverContent>
    </Popover>
  );
}
