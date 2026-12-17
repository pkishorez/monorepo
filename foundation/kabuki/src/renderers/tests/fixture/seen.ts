import type { Blocker } from '../../../shared/routing/types.ts';

interface Drawing {
  readonly path: string;
  readonly send: unknown;
}

let draws: Record<string, number> = {};
let sends: Record<string, (message: unknown) => void> = {};
let held: Array<object> = [];

export const seen: {
  blocker: Blocker;
  blocks: boolean;
  breaks: Error | undefined;
} = { blocker: { state: 'idle' }, blocks: false, breaks: undefined };

export const drew = (self: Drawing): void => {
  draws[self.path] = (draws[self.path] ?? 0) + 1;
  sends[self.path] = self.send as (message: unknown) => void;
};

export const holding = <H extends object>(
  handles: ReadonlyArray<H>,
): ReadonlyArray<H> => {
  held = [...held, ...handles.filter((handle) => !held.includes(handle))];
  return held as Array<H>;
};

export const drawn = () => draws;

export const forgetDraws = () => {
  draws = {};
};

export const sendTo = (path: string, message: unknown) => {
  const send = sends[path];
  if (!send) throw new Error(`no View of ${path} was drawn`);
  send(message);
};

export const startAfresh = () => {
  draws = {};
  sends = {};
  held = [];
  Object.assign(seen, {
    blocker: { state: 'idle' },
    blocks: false,
    breaks: undefined,
  });
};
