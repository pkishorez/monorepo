import { join, type Message, type Part } from '@kestack/ai-toolkit/projection';
import type { MessagePage } from '@kestack/connect-plugin-code/api';
import type { Window } from '../index.ts';
import type { Question } from './items/index.ts';

const JOINED = 64;

const KEPT = 100;

export const windowOf = ({ messages, older, newest }: MessagePage): Window => ({
  messages,
  older,
  newest,
});

export const arrived = (
  window: Window,
  incoming: ReadonlyArray<Message>,
  newest: string,
): Window => {
  const known = new Set(
    window.messages.slice(-JOINED).map((message) => message.id),
  );
  const fresh = incoming.filter((message) => !known.has(message.id));
  if (fresh.length === 0) return { ...window, newest };
  const cut = Math.max(0, window.messages.length - JOINED);
  return {
    ...window,
    newest,
    messages: [
      ...window.messages.slice(0, cut),
      ...join([...window.messages.slice(cut), ...fresh]),
    ],
  };
};

export const paged = (window: Window, page: MessagePage): Window => ({
  ...window,
  older: page.older,
  messages: join([...page.messages, ...window.messages]),
});

export const keptOf = (window: Window): MessagePage => {
  const { messages, older, newest } = window;
  if (messages.length <= KEPT) return { messages, older, newest };
  const kept = messages.slice(-KEPT);
  return { messages: kept, older: kept[0]?.id ?? older, newest };
};

type Context = Extract<Part, { readonly type: 'context' }>;

export const contextOf = (messages: ReadonlyArray<Message>): Context | null => {
  for (let at = messages.length - 1; at >= 0; at--) {
    const message = messages[at]!;
    if (message.agent !== null) continue;
    for (const part of message.parts) if (part.type === 'context') return part;
  }
  return null;
};

export const questionOf = (
  messages: ReadonlyArray<Message>,
  requests: ReadonlyArray<string>,
): Question | null => {
  if (requests.length === 0) return null;
  const open = new Set(requests);
  for (let at = messages.length - 1; at >= 0; at--)
    for (const part of messages[at]!.parts)
      if (part.type === 'question' && open.has(part.request)) return part;
  return null;
};
