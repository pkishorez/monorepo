import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, Ref } from 'react';
import { RotateCwIcon } from 'lucide-react';
import { SwipeRow } from '@kestack/web-platform/recipes/swipe-row';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import type { Shown } from '../logic/shared/index.ts';

const CHECKBOX = 'button[role="checkbox"]';

const SETTLE_MS = 380;

const EASE_OUT = [0.32, 0.72, 0, 1] as const;

const focusBeside = (row: HTMLElement) => {
  const item = row.closest('li');
  const beside = item?.nextElementSibling ?? item?.previousElementSibling;
  beside?.querySelector<HTMLElement>(CHECKBOX)?.focus();
};

const ROUND =
  'mt-0.5 size-[22px] rounded-full border-[1.5px] border-muted-foreground/45 pointer-fine:size-[18px] [&_svg]:size-3.5 pointer-fine:[&_svg]:size-3';

const CHECKED_QUIET =
  'data-checked:border-transparent data-checked:bg-muted-foreground/70';

const STRIKE =
  'bg-[linear-gradient(currentColor,currentColor)] bg-no-repeat [background-position:0_58%] transition-[background-size] duration-200 ease-out motion-reduce:transition-none';

function Title({
  title,
  done,
}: {
  readonly title: string;
  readonly done: boolean;
}) {
  return (
    <span
      className={`min-w-0 flex-1 py-px text-control wrap-anywhere text-pretty ${done ? 'text-muted-foreground' : 'text-foreground'} transition-colors duration-200 ease-out`}
    >
      <span
        className={`${STRIKE} ${done ? 'bg-size-[100%_1px]' : 'bg-size-[0%_1px]'}`}
      >
        {title}
      </span>
    </span>
  );
}

const useSettling = (done: boolean, onMark: (done: boolean) => void) => {
  const [settling, setSettling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(onMark);
  latest.current = onMark;
  useEffect(
    () => () => {
      if (timer.current === null) return;
      clearTimeout(timer.current);
      latest.current(true);
    },
    [],
  );
  const toggle = (checked: boolean) => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!checked || done) {
      setSettling(false);
      if (checked !== done) latest.current(checked);
      return;
    }
    setSettling(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      latest.current(true);
    }, SETTLE_MS);
  };
  return { shown: settling || done, toggle };
};

function Retry({
  title,
  disabled,
  onRetry,
}: {
  readonly title: string;
  readonly disabled: boolean;
  readonly onRetry: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`“${title}” wasn’t saved. Try again`}
      onClick={onRetry}
      className="relative mt-2 flex h-9 shrink-0 items-center gap-1.5 self-start rounded-full px-2.5 text-caption text-(--failed-foreground,var(--destructive)) outline-none touch-manipulation select-none [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out after:absolute after:-inset-y-1 after:inset-x-0 focus-visible:outline-2 focus-visible:outline-ring active:opacity-60 disabled:opacity-50 pointer-fine:mt-1"
    >
      <RotateCwIcon aria-hidden className="size-3.5" strokeWidth={2.25} />
      Try again
    </button>
  );
}

export function Row({
  ref,
  todo,
  online,
  onMark,
  onRemove,
  onRetry,
}: {
  readonly ref?: Ref<HTMLLIElement>;
  readonly todo: Shown;
  readonly online: boolean;
  readonly onMark: (done: boolean) => void;
  readonly onRemove: () => void;
  readonly onRetry: () => void;
}) {
  const removable = todo.writable || todo.unsaved?._tag === 'Add';
  const { shown, toggle } = useSettling(todo.done, onMark);
  const removeOn = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (!removable) return;
    event.preventDefault();
    focusBeside(event.currentTarget);
    onRemove();
  };
  return (
    <motion.li
      ref={ref}
      layout="position"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
    >
      <SwipeRow
        direction="left"
        enabled={removable}
        sounds={false}
        onSwipe={onRemove}
        className="rounded-2xl"
      >
        <div onKeyDown={removeOn} className="flex w-full px-2">
          <label className="flex min-h-13 min-w-0 flex-1 cursor-pointer items-start gap-3.5 py-3.5 select-none has-data-disabled:cursor-default pointer-fine:min-h-11 pointer-fine:gap-3 pointer-fine:py-2.5">
            <Checkbox
              checked={shown}
              disabled={!todo.writable}
              onCheckedChange={(checked) => toggle(checked === true)}
              className={todo.done ? `${ROUND} ${CHECKED_QUIET}` : ROUND}
            />
            <Title title={todo.title} done={shown} />
          </label>
          {todo.unsaved !== null && (
            <Retry title={todo.title} disabled={!online} onRetry={onRetry} />
          )}
        </div>
      </SwipeRow>
    </motion.li>
  );
}
