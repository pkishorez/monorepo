import { EASINGS } from '../../foundations/index.ts';

const OUT = EASINGS.find(({ name }) => name === 'out')!.curve;

export const OPENS = { duration: 0.25, ease: OUT } as const;

export const CLOSES = { duration: 0.2, ease: OUT } as const;

const LOOKS_DONE = 0.98;

export const nearly = (
  value: {
    readonly get: () => number;
    readonly on: (event: 'change', each: (now: number) => void) => () => void;
  },
  to: number,
  then: () => void,
) => {
  const from = value.get();
  const span = to - from;
  let done = false;
  const arrive = () => {
    if (done) return;
    done = true;
    queueMicrotask(stop);
    then();
  };
  const stop = value.on('change', (now) => {
    if (span === 0 || (now - from) / span >= LOOKS_DONE) arrive();
  });
  if (span === 0) arrive();
  return () => {
    done = true;
    stop();
  };
};
