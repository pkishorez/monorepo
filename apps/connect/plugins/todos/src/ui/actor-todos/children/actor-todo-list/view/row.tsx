import { motion, useReducedMotion } from 'motion/react';
import type { KeyboardEvent } from 'react';
import {
  ListCheck,
  ListItem,
  ListText,
} from '@kestack/web-platform/ui/blocks/list';
import { SwipeRow } from '@kestack/web-platform/recipes/swipe-row';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import type { Shown } from '../logic/shared/index.ts';
import { Reveal } from './reveal.tsx';

const CHECKBOX = 'button[role="checkbox"]';

const focusBeside = (row: HTMLElement) => {
  const item = row.closest('li');
  const beside = item?.nextElementSibling ?? item?.previousElementSibling;
  beside?.querySelector<HTMLElement>(CHECKBOX)?.focus();
};

const STRIKE = {
  backgroundImage:
    'linear-gradient(color-mix(in oklab, currentColor 60%, transparent), color-mix(in oklab, currentColor 60%, transparent))',
  backgroundRepeat: 'no-repeat',
  backgroundPosition: '0 55%',
} as const;

function Title({
  title,
  done,
}: {
  readonly title: string;
  readonly done: boolean;
}) {
  const reduced = useReducedMotion() === true;
  return (
    <span
      className={
        done
          ? 'text-control wrap-anywhere text-muted-foreground transition-colors duration-200 ease-out'
          : 'text-control wrap-anywhere transition-colors duration-200 ease-out'
      }
    >
      <motion.span
        initial={{ backgroundSize: '0% 1px' }}
        animate={{ backgroundSize: done ? '100% 1px' : '0% 1px' }}
        transition={{ duration: reduced ? 0 : 0.25, ease: [0.23, 1, 0.32, 1] }}
        style={STRIKE}
      >
        {title}
      </motion.span>
    </span>
  );
}

export function Row({
  todo,
  returned,
  onMark,
  onRemove,
}: {
  readonly todo: Shown;
  readonly returned: number;
  readonly onMark: (done: boolean) => void;
  readonly onRemove: () => void;
}) {
  const removeOn = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (!todo.writable) return;
    event.preventDefault();
    focusBeside(event.currentTarget);
    onRemove();
  };
  return (
    <ListItem divider="check" className="before:right-2 before:z-1">
      <Reveal>
        <SwipeRow
          key={`${todo.id}-${returned}`}
          direction="left"
          enabled={todo.writable}
          sounds={false}
          onSwipe={onRemove}
          className="rounded-xl"
        >
          <div onKeyDown={removeOn} className="flex w-full px-(--gutter)">
            <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-start gap-3 py-4 select-none has-data-disabled:cursor-default pointer-fine:min-h-12 pointer-fine:py-3">
              <ListCheck line="body">
                <Checkbox
                  checked={todo.done}
                  disabled={!todo.writable}
                  onCheckedChange={(checked) => onMark(checked === true)}
                />
              </ListCheck>
              <ListText>
                <Title title={todo.title} done={todo.done} />
              </ListText>
            </label>
          </div>
        </SwipeRow>
      </Reveal>
    </ListItem>
  );
}
