import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Spinner } from '../../components/spinner/index.ts';
import { cn, EASINGS } from '../../foundations/index.ts';
import {
  ACTION_CLASS,
  BAR_CLASS,
  ICON_CLASS,
  MESSAGE_CLASS,
  NOTE_CLASS,
  PROGRESS_CLASS,
  TEXT_CLASS,
  TITLE_CLASS,
} from './styles.ts';

/*
 * What a whole page says when it has nothing to show: what is happening,
 * what to do, and at most one thing to press. `Empty` is for a place in a
 * page; this is the page.
 *
 * Its parts stay where they are whatever it says, so a page that goes
 * from connecting to away to not working only changes its words. They
 * cross-fade in 150ms, and nothing fades the first time. It is a status
 * region, so a screen reader says each new message, and it never takes
 * the keyboard.
 */

const FADE = {
  duration: 0.15,
  ease: [...EASINGS[0].curve],
} as const;

export type PageMessageProps = {
  readonly icon: ReactNode;
  /** What is happening: "Studio is away". */
  readonly title: string;
  /** What to do about it, in a sentence. */
  readonly children?: ReactNode;
  /** The one thing to press: a Button. */
  readonly action?: ReactNode;
  /**
   * Work under way: `true` for a spinner, or how far it is from 0 to 1
   * for a bar. Shown where the action goes, when there is none.
   */
  readonly progress?: boolean | number;
  /** Why the action did not work, under it. */
  readonly note?: ReactNode;
  /** Added last, such as room for the screen's safe area. */
  readonly className?: string;
};

function Progress({
  title,
  value,
}: {
  readonly title: string;
  readonly value: boolean | number;
}) {
  if (value === false) return null;
  if (value === true) return <Spinner aria-hidden size="large" />;
  const done = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={title}
      aria-valuenow={Math.round(done * 100)}
      className={PROGRESS_CLASS}
    >
      <span className={BAR_CLASS} style={{ transform: `scaleX(${done})` }} />
    </div>
  );
}

/** A page's one message, at a fixed place in it. */
export function PageMessage({
  icon,
  title,
  children,
  action,
  progress = false,
  note,
  className,
}: PageMessageProps) {
  return (
    <div data-slot="page-message" className={cn(MESSAGE_CLASS, className)}>
      <div
        role="status"
        className="grid w-full shrink-0 justify-items-center *:[grid-area:1/1]"
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE}
            className="flex flex-col items-center"
          >
            <div aria-hidden className={ICON_CLASS}>
              {icon}
            </div>
            <h2 className={TITLE_CLASS}>{title}</h2>
            <div className={TEXT_CLASS}>{children}</div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className={ACTION_CLASS}>
        {action ?? <Progress title={title} value={progress} />}
      </div>
      {note !== undefined && note !== null && (
        <p role="alert" className={NOTE_CLASS}>
          {note}
        </p>
      )}
    </div>
  );
}
