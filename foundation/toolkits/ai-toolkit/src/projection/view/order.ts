import type { Message } from '../shared/index.ts';

export interface Run {
  order: number;
  waiting: boolean;
}

export interface Ordered {
  readonly messages: ReadonlyArray<Message>;
  readonly waiting: ReadonlySet<string>;
}

export const orderRuns = (messages: ReadonlyArray<Message>): Ordered => {
  const runs = new Map<string, Run>();
  const outside: Array<number> = [];
  let latest = -1;
  messages.forEach((message, index) => {
    if (message.run === null) {
      if (message.parts.some((part) => part.type === 'interrupted')) {
        for (const run of runs.values())
          if (run.waiting) {
            run.waiting = false;
            run.order = index;
          }
        latest = index;
      }
      outside[index] = latest;
      return;
    }
    const known = runs.get(message.run);
    const run = known ?? { order: index, waiting: false };
    if (known === undefined) runs.set(message.run, run);
    for (const part of message.parts) {
      if (part.type === 'queued') run.waiting = true;
      if (run.waiting && (part.type === 'began' || part.type === 'end')) {
        run.waiting = false;
        run.order = index;
      }
    }
    if (!run.waiting) latest = Math.max(latest, run.order);
  });
  const placeOf = (message: Message, index: number): number =>
    message.run === null
      ? (outside[index] ?? -1)
      : (runs.get(message.run)?.order ?? index);
  return {
    messages: messages
      .map((message, index) => ({ message, index }))
      .sort(
        (a, b) =>
          placeOf(a.message, a.index) - placeOf(b.message, b.index) ||
          a.index - b.index,
      )
      .map(({ message }) => message),
    waiting: new Set(
      [...runs].flatMap(([id, run]) => (run.waiting ? [id] : [])),
    ),
  };
};
