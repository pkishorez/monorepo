import { Schema } from 'effect';
import { expect } from 'vitest';
import {
  ChatSchema,
  MessageSchema,
  project,
  RecordSchema,
  view,
  type AgentRecord,
  type Chat,
  type ChatItem,
  type Message,
} from '../index.ts';

const strict = { onExcessProperty: 'error' } as const;

const record = Schema.decodeUnknownSync(RecordSchema, strict);
const message = Schema.decodeUnknownSync(MessageSchema, strict);
const chat = Schema.decodeUnknownSync(ChatSchema, strict);

export const throughJson = <A>(value: A): A =>
  JSON.parse(JSON.stringify(value)) as A;

export const messagesOf = (
  records: ReadonlyArray<AgentRecord>,
): ReadonlyArray<Message> =>
  records.flatMap((one, index) => {
    const id = String(index).padStart(6, '0');
    return project({ id, record: one }) ?? [];
  });

const itemsOf = (shown: Chat): ReadonlyArray<ChatItem> => [
  ...shown.items,
  ...Object.values(shown.agents).flatMap((agent) => agent.items),
];

export const unfinished = (shown: Chat): ReadonlyArray<string> => [
  ...(shown.running ? ['run'] : []),
  ...shown.queued.map((queued) => `queued ${queued.id}`),
  ...shown.jobs.flatMap((job) =>
    job.status === 'running' ? [`job ${job.id}`] : [],
  ),
  ...Object.values(shown.agents).flatMap((agent) =>
    agent.status === 'running' ? [`agent ${agent.id}`] : [],
  ),
  ...itemsOf(shown).flatMap((item) =>
    item.type === 'tool' && item.status === 'running'
      ? [`tool ${item.tool.id}`]
      : item.type === 'question' && item.status === 'open'
        ? [`question ${item.question.request}`]
        : [],
  ),
];

export const checkRecords = (records: ReadonlyArray<AgentRecord>): Chat => {
  for (const one of records) {
    expect(throughJson(one)).toEqual(one);
    record(one);
  }
  const messages = messagesOf(records);
  expect(messagesOf(throughJson(records))).toEqual(messages);
  for (const one of messages) {
    message(one);
    expect(throughJson(one)).toEqual(one);
  }
  for (let end = 0; end <= messages.length; end += 1) {
    chat(view(messages.slice(0, end)));
    chat(view(messages.slice(end)));
  }
  const last = records.at(-1);
  if (last !== undefined)
    records.forEach((_, end) => {
      const cut = messagesOf([
        ...records.slice(0, end),
        { ...last, run: null, data: { type: 'interrupted' } },
      ]);
      expect(unfinished(view(cut))).toEqual([]);
    });
  return view(messages);
};
