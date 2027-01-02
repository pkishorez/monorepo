import type { Message } from '../shared/index.ts';

interface Entry {
  readonly message: Message;
  readonly index: number;
}

interface Run {
  order: number;
  waiting: boolean;
  isGiven: boolean;
}

export interface Order {
  readonly begun: ReadonlyArray<Message>;
  readonly next: (message: Message) => ReadonlyArray<Message> | null;
  readonly waiting: () => ReadonlyArray<Message>;
}

export const makeOrder = (messages: ReadonlyArray<Message>): Order => {
  const runs = new Map<string, Run>();
  let latest = -1;
  let held: Array<Entry> = [];

  const placeOf = ({ message, index }: Entry): number => {
    if (message.run === null) {
      if (message.parts.some((part) => part.type === 'interrupted')) {
        for (const run of runs.values())
          if (run.waiting) {
            run.waiting = false;
            run.order = index;
          }
        latest = index;
      }
      return latest;
    }
    const known = runs.get(message.run);
    const run = known ?? { order: index, waiting: false, isGiven: false };
    if (known === undefined) runs.set(message.run, run);
    for (const part of message.parts) {
      if (part.type === 'queued') run.waiting = true;
      if (run.waiting && (part.type === 'began' || part.type === 'end')) {
        run.waiting = false;
        run.order = index;
      }
    }
    if (!run.waiting) latest = Math.max(latest, run.order);
    return run.order;
  };

  const runOf = ({ message }: Entry) =>
    message.run === null ? undefined : runs.get(message.run);
  const isWaiting = (entry: Entry) => runOf(entry)?.waiting === true;
  const give = (entries: ReadonlyArray<Entry>) =>
    entries.map((entry) => {
      const run = runOf(entry);
      if (run !== undefined) run.isGiven = true;
      return entry.message;
    });

  const placed = messages.map((message, index) => {
    const entry = { message, index };
    return { entry, place: placeOf(entry) };
  });
  held = placed.flatMap(({ entry }) => (isWaiting(entry) ? [entry] : []));
  const sorted = placed
    .flatMap(({ entry, place }) =>
      isWaiting(entry) ? [] : [{ entry, place: runOf(entry)?.order ?? place }],
    )
    .sort((a, b) => a.place - b.place || a.entry.index - b.entry.index);
  let reach = sorted.at(-1)?.place ?? -1;
  let count = messages.length;

  return {
    begun: give(sorted.map(({ entry }) => entry)),
    next: (message) => {
      const entry = { message, index: count };
      count += 1;
      const orderBefore = runOf(entry)?.order;
      const place = placeOf(entry);
      const run = runOf(entry);
      if (run?.isGiven && (run.waiting || run.order !== orderBefore))
        return null;
      const ready = [...held, entry].filter((one) => !isWaiting(one));
      held = [...held, entry].filter(isWaiting);
      if (ready.length === 0) return [];
      if (place < reach) return null;
      reach = place;
      return give(ready);
    },
    waiting: () =>
      held
        .toSorted(
          (a, b) => runOf(a)!.order - runOf(b)!.order || a.index - b.index,
        )
        .map(({ message }) => message),
  };
};
