import { useState } from 'react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import type { Moment } from '../logic/shared/index.ts';

const exactOf = (at: number) =>
  new Date(at).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export function useExact() {
  const [exact, setExact] = useState(false);
  return { exact, toggle: () => setExact((now) => !now) };
}

export function MomentText({
  moment,
  exact,
}: {
  readonly moment: Moment;
  readonly exact: boolean;
}) {
  return exact ? (
    <time dateTime={new Date(moment.at).toISOString()} className="tabular-nums">
      {moment.verb} {exactOf(moment.at)}
    </time>
  ) : (
    <>
      {moment.verb} <Freshness at={moment.at} />
    </>
  );
}
