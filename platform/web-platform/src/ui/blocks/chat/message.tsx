import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Spinner } from '../../components/spinner/index.ts';
import { cn } from '../../foundations/index.ts';
import { elapsed } from './elapsed.ts';
import {
  ACTIONS_CLASS,
  ACTIVITY_CLASS,
  ACTIVITY_TIME_CLASS,
  REPLY_CLASS,
  USER_CLASS,
  WRITING_CLASS,
  WRITING_DOT_CLASS,
  WRITING_STAGGER_MS,
} from './styles.ts';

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

export type ActivityProps = {
  /** What is happening now, in a few words, such as the tool in use. */
  readonly children: ReactNode;
  /** Since when, in ms since the epoch: how long it has been counts up after it. */
  readonly since?: number;
};

/** One quiet line under a reply saying what is happening now, as which tool is in use, and for how long. */
export function Activity({ children, since }: ActivityProps) {
  return (
    <p role="status" className={ACTIVITY_CLASS}>
      <Spinner aria-hidden />
      <span className="min-w-0 truncate">{children}</span>
      {since !== undefined && <Elapsed since={since} />}
    </p>
  );
}

function Elapsed({ since }: { readonly since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span aria-hidden className={ACTIVITY_TIME_CLASS}>
      {elapsed(since, now)}
    </span>
  );
}
