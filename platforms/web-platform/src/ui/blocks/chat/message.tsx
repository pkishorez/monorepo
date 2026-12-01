import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  ACTIONS_CLASS,
  REPLY_CLASS,
  USER_CLASS,
  WRITING_CLASS,
  WRITING_DOT_CLASS,
  WRITING_STAGGER_MS,
} from './styles.ts';

/*
 * One message's frame. What the person said is a bubble at the end of the
 * line, its words as typed; a reply is open text at a reading measure,
 * holding whatever the caller draws in it: Markdown, a tool's line, a
 * `Writing` while it arrives, `MessageActions` under it. The frame says
 * who it is from (`data-from`), so a transcript sets a turn apart.
 */

export type MessageProps = {
  /** Who it is from: the person, or the reply to them. */
  readonly from: 'user' | 'reply';
  /** Places it. */
  readonly className?: string;
  readonly children: ReactNode;
};

/** A message: the person's bubble, or a reply's column. */
export function Message({ from, className, children }: MessageProps) {
  return (
    <div
      data-from={from}
      className={cn(from === 'user' ? USER_CLASS : REPLY_CLASS, className)}
    >
      {children}
    </div>
  );
}

/** The actions under a reply, such as Copy: `quiet` buttons, the first `flush="start"`. */
export function MessageActions({ children }: { readonly children: ReactNode }) {
  return <div className={ACTIONS_CLASS}>{children}</div>;
}

export type WritingProps = {
  /** What screen readers hear: who is writing. */
  readonly label?: string;
};

/** Three dots that pulse in turn while a reply is being written. */
export function Writing({ label = 'Writing' }: WritingProps) {
  return (
    <span role="status" className={WRITING_CLASS}>
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((each) => (
        <span
          key={each}
          aria-hidden
          style={{ animationDelay: `${each * WRITING_STAGGER_MS}ms` }}
          className={WRITING_DOT_CLASS}
        />
      ))}
    </span>
  );
}
