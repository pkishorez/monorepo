import { CheckIcon, ListPlusIcon } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  type Ask,
  coversOf,
  isAway,
  isKept,
  isWritable,
  keyOf,
  type Shown,
  whereIs,
} from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { ItemActions, More, percent, Trouble, workOf } from './shared/index.ts';
import { Thumb } from './thumb.tsx';

const EASE = [0.32, 0.72, 0, 1] as const;

const captionOf = (item: Shown, showPlace: boolean) => {
  const copy = coversOf(item);
  if (copy?.state === 'keeping')
    return `Keeping on this device ${percent(copy.progress)}`;
  const work = workOf(item);
  if (item.online && item.state === 'failed')
    return item.kind === 'video' ? 'Couldn’t download it' : item.source;
  if (item.online && work !== null)
    return work.done > 0 ? `${work.name} ${percent(work.done)}` : work.name;
  return [
    showPlace ? whereIs(item) : null,
    isAway(item) ? `On ${item.computerName}, away` : item.source,
    isKept(item) ? 'On this device' : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');
};

const PRESS =
  'outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

function Row({
  self,
  item,
  showPlace,
}: {
  readonly self: Self;
  readonly item: Shown;
  readonly showPlace: boolean;
}) {
  const { send } = self;
  const away = isAway(item);
  const where = { computer: item.computer, id: item.id };
  const ask = (asked: Ask) => send({ _tag: 'ItemAsked', ...where, ask: asked });
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.25, ease: EASE }}
      className="border-b-(length:--hairline) border-border last:border-transparent"
    >
      <SwipeRow
        key={`${item.next}:${item.unsaved === null}`}
        direction={item.next ? 'right' : 'left'}
        tone="quiet"
        enabled={isWritable(item)}
        label={
          item.next ? (
            <>
              <CheckIcon aria-hidden /> Done
            </>
          ) : (
            <>
              <ListPlusIcon aria-hidden /> Up next
            </>
          )
        }
        onSwipe={() =>
          send({ _tag: item.next ? 'Finished' : 'NextPicked', ...where })
        }
        className="-mx-4 rounded-none"
      >
        <ContextMenu
          label={item.title}
          items={<ItemActions item={item} onAsk={ask} />}
          className="mx-2 flex items-center gap-2 px-2"
        >
          <button
            type="button"
            aria-label={`Open “${item.title}”`}
            onClick={() => send({ _tag: 'ItemOpened', ...where })}
            className={`${PRESS} flex min-w-0 flex-1 items-center gap-3 rounded-control py-2.5 text-left`}
          >
            <Thumb
              item={item}
              className={`w-24 @xl/page:w-32 ${away ? 'opacity-40 grayscale' : ''}`}
            />
            <span className={`min-w-0 flex-1 ${away ? 'opacity-50' : ''}`}>
              <span className="line-clamp-2 text-[0.9375rem]/5 font-medium text-pretty wrap-anywhere">
                {item.title}
              </span>
              <span className="mt-0.5 block truncate text-caption text-muted-foreground tabular-nums">
                {captionOf(item, showPlace)}
              </span>
            </span>
          </button>
          {item.next && (
            <Button
              variant="secondary"
              size="sm"
              disabled={!isWritable(item)}
              aria-label={`Done with “${item.title}”`}
              onClick={() => send({ _tag: 'Finished', ...where })}
            >
              Done
            </Button>
          )}
          <span className={item.next ? 'hidden pointer-fine:block' : '-mr-2.5'}>
            <More quiet item={item} />
          </span>
        </ContextMenu>
      </SwipeRow>
      {item.unsaved !== null && (
        <div className="pb-2.5">
          <Trouble item={item} onAsk={ask} />
        </div>
      )}
    </motion.li>
  );
}

export function Rows({
  self,
  items,
  label,
  showPlace = false,
}: {
  readonly self: Self;
  readonly items: ReadonlyArray<Shown>;
  readonly label: string;
  readonly showPlace?: boolean;
}) {
  return (
    <ul aria-label={label}>
      <MotionConfig reducedMotion="user">
        <AnimatePresence initial={false} mode="popLayout">
          {items.map((item) => (
            <Row
              key={keyOf(item)}
              self={self}
              item={item}
              showPlace={showPlace}
            />
          ))}
        </AnimatePresence>
      </MotionConfig>
    </ul>
  );
}
