import type { ReactNode } from 'react';
import { ChevronLeftIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tabs,
  TabsPanel,
  TabsPanels,
} from '@kestack/web-platform/ui/components/tabs';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { QuestionNow } from '../shared/index.ts';
import { SOFT_CLASS } from '../../../view/shared/index.ts';
import { Question } from './question.tsx';
import { usePagesHeight } from './use-pages-height.ts';

const PILL_CLASS = 'rounded-full px-5 text-control pointer-fine:px-5';

const main = (isMain: boolean) =>
  isMain
    ? ({ variant: 'primary', className: PILL_CLASS } as const)
    : ({
        variant: 'secondary',
        className: cn(PILL_CLASS, SOFT_CLASS),
      } as const);

export function Questions({
  now,
  isOff,
  isRecording,
  ownWords,
  onShow,
  onPick,
  onSend,
}: {
  readonly now: QuestionNow;
  readonly isOff: boolean;
  readonly isRecording: boolean;
  readonly ownWords: (page: QuestionNow['pages'][number]) => ReactNode;
  readonly onShow: (itemId: string) => void;
  readonly onPick: (itemId: string, choiceId: string) => void;
  readonly onSend: () => void;
}) {
  const { pages, at, count, shown, before, next, missed, send } = now;
  const { frame, height, onScroll } = usePagesHeight();
  return (
    <>
      <motion.div ref={frame} className="overflow-clip" style={{ height }}>
        <Tabs
          value={shown?.item.id ?? ''}
          onValueChange={(itemId) => onShow(`${itemId}`)}
        >
          <TabsPanels
            onScrollCapture={onScroll}
            className={cn(isRecording && 'overflow-x-hidden')}
            {...(isRecording && { 'data-zone-gesture': 'disabled' })}
          >
            {pages.map((page) => (
              <TabsPanel
                key={page.item.id}
                value={page.item.id}
                aria-label={page.item.text}
                className="max-h-[50dvh] overflow-y-auto overscroll-contain"
              >
                <Question
                  page={page}
                  detail={now.detail}
                  isOff={isOff}
                  ownWords={ownWords(page)}
                  onPick={(choiceId) => onPick(page.item.id, choiceId)}
                />
              </TabsPanel>
            ))}
          </TabsPanels>
        </Tabs>
      </motion.div>
      {missed !== null && (
        <div className="mx-3 mt-2 flex items-center gap-2.5 rounded-3xl bg-foreground/6 py-2 pr-2 pl-4">
          <p className="min-w-0 flex-1 text-label text-pretty">{missed.line}</p>
          <Button
            type="button"
            disabled={isOff}
            className="rounded-full px-4"
            onClick={() => onShow(missed.itemId)}
          >
            Go to question {missed.number}
          </Button>
        </div>
      )}
      <div className="flex h-16 items-center gap-2 px-3 pt-2 pb-3">
        {count > 1 && (
          <>
            <Button
              type="button"
              variant="quiet"
              size="icon"
              className={cn('rounded-full', before === null && 'invisible')}
              aria-label="Previous question"
              disabled={isOff || before === null}
              onClick={() => {
                if (before !== null) onShow(before);
              }}
            >
              <ChevronLeftIcon aria-hidden className="size-5!" />
            </Button>
            <Dots pages={pages} at={at} />
          </>
        )}
        <div className="ml-auto flex gap-2">
          {next !== null && (
            <Button
              type="submit"
              {...main(send === null && shown?.isAnswered === true)}
              disabled={isOff}
              onClick={({ currentTarget }) => {
                currentTarget.focus({ preventScroll: true });
                onShow(next);
              }}
            >
              Next
            </Button>
          )}
          {send !== null && (
            <Button
              type={now.answered === 0 ? 'button' : 'submit'}
              {...main(send.isMain)}
              haptic="none"
              disabled={isOff}
              onClick={onSend}
            >
              {send.label}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

function Dots({ pages, at }: Pick<QuestionNow, 'pages' | 'at'>) {
  return (
    <div aria-hidden className="flex items-center gap-1.5">
      {pages.map(({ item, isAnswered }, index) => (
        <span
          key={item.id}
          className={cn(
            'h-2 rounded-full transition-[width,background-color] duration-200 ease-out motion-reduce:transition-none',
            index === at ? 'w-5.5' : 'w-2',
            isAnswered
              ? 'bg-foreground'
              : 'inset-ring-[1.5px] inset-ring-muted-foreground',
          )}
        />
      ))}
    </div>
  );
}
