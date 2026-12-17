export interface Redrawn {
  readonly born: number;
  readonly isConnected: boolean;
  redraw(): void;
  fail(error: unknown): void;
  drop(): void;
}

let born = 0;
let making: Array<Redrawn> | undefined;

export const beBorn = (made: Redrawn): number => {
  making?.push(made);
  return born++;
};

export const attempt = (work: () => void): void => {
  const outer = making;
  const made: Array<Redrawn> = [];
  making = made;
  try {
    work();
    if (outer) for (const each of made) outer.push(each);
  } catch (error) {
    for (const each of made) each.drop();
    throw error;
  } finally {
    making = outer;
  }
};

const waiting = new Set<Redrawn>();
let afterwards: Array<() => void> = [];
let asked = false;

const ask = () => {
  if (asked) return;
  asked = true;
  queueMicrotask(flush);
};

export const schedule = (changed: Redrawn): void => {
  waiting.add(changed);
  ask();
};

export const after = (work: () => void): void => {
  afterwards.push(work);
  ask();
};

const flush = () => {
  const failures: Array<unknown> = [];
  const guard = (work: () => void) => {
    try {
      work();
    } catch (error) {
      failures.push(error);
    }
  };
  while (waiting.size > 0 || afterwards.length > 0) {
    if (waiting.size > 0) {
      for (const each of [...waiting].sort((a, b) => a.born - b.born)) {
        if (!waiting.delete(each) || !each.isConnected) continue;
        try {
          attempt(() => each.redraw());
        } catch (error) {
          guard(() => each.fail(error));
        }
      }
      continue;
    }
    const work = afterwards;
    afterwards = [];
    work.forEach(guard);
  }
  asked = false;
  for (const error of failures)
    queueMicrotask(() => {
      throw error;
    });
};
