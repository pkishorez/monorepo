import { CheckIcon } from 'lucide-react';
import {
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { longDate } from '../../../logic/shared/index.ts';
import { placed } from './placed.ts';

export function HabitRow({
  name,
  caption,
  days,
  done,
  today,
  onOpen,
  onToggle,
}: {
  readonly name: string;
  readonly caption: string;
  readonly days: ReadonlyArray<string>;
  readonly done: ReadonlyArray<boolean>;
  readonly today: string;
  readonly onOpen: () => void;
  readonly onToggle: (day: string) => void;
}) {
  return (
    <ListItem>
      <button
        type="button"
        {...ROW_DATA}
        onClick={onOpen}
        className={rowClass({ lines: 2 })}
      >
        <ListText>
          <ListTitle>{name}</ListTitle>
          <ListCaption>{caption}</ListCaption>
        </ListText>
        <ListChevron />
      </button>
      <div
        role="group"
        aria-label={`${name}, the last days`}
        className="flex gap-1 px-(--gutter) pb-3"
      >
        {days.map((day, index) => {
          const on = done[index] === true;
          return (
            <Button
              key={day}
              variant={on ? 'primary' : 'secondary'}
              size="icon"
              aria-pressed={on}
              aria-label={`${longDate(day)}${day === today ? ', today' : ''}`}
              onClick={() => onToggle(day)}
              className={placed(index, days.length)}
            >
              {on && <CheckIcon aria-hidden />}
            </Button>
          );
        })}
      </div>
    </ListItem>
  );
}
