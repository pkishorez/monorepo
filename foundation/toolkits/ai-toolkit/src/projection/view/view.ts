import type { Message, Part } from '../shared/index.ts';
import type { Chat } from './chat.ts';
import { makeFold } from './fold.ts';
import type { Place } from './fold.ts';
import { makeOrder } from './order.ts';

interface Viewed {
  messages: ReadonlyArray<Message>;
  chat: Chat;
  readonly grow: (added: ReadonlyArray<Message>) => Chat | null;
}

const partsOf = ({
  id,
  run,
  at,
  parts,
}: Message): ReadonlyArray<{ readonly place: Place; readonly part: Part }> =>
  parts.map((part, index) => ({
    place: { id: index === 0 ? id : `${id}:${index}`, run, at },
    part,
  }));

const queuedIn = (waiting: ReadonlyArray<Message>): Chat['queued'] =>
  waiting
    .flatMap(partsOf)
    .flatMap(({ place, part }) =>
      part.type === 'prompt'
        ? [{ ...place, text: part.text, images: part.images }]
        : [],
    );

const open = (messages: ReadonlyArray<Message>): Viewed => {
  const order = makeOrder(messages);
  const fold = makeFold();
  const add = (message: Message) => {
    for (const { place, part } of partsOf(message))
      fold.add(place, message.agent, part);
  };
  const read = () => fold.read(queuedIn(order.waiting()));
  order.begun.forEach(add);
  return {
    messages,
    chat: read(),
    grow: (added) => {
      for (const message of added) {
        const ready = order.next(message);
        if (ready === null) return null;
        ready.forEach(add);
      }
      return read();
    },
  };
};

const goesOnFrom = (
  before: ReadonlyArray<Message>,
  messages: ReadonlyArray<Message>,
) =>
  before.length <= messages.length &&
  before.every((message, index) => message === messages[index]);

const seen = new WeakMap<Message, Viewed>();

export const view = (messages: ReadonlyArray<Message>): Chat => {
  const first = messages[0];
  if (first === undefined) return open(messages).chat;
  const known = seen.get(first);
  if (known !== undefined && goesOnFrom(known.messages, messages)) {
    const added = messages.slice(known.messages.length);
    const chat = added.length === 0 ? known.chat : known.grow(added);
    if (chat !== null) {
      known.messages = messages;
      known.chat = chat;
      return chat;
    }
  }
  const opened = open(messages);
  seen.set(first, opened);
  return opened.chat;
};
