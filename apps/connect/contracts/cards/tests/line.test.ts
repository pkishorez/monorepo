import { afterEach, expect, it, vi } from 'vitest';
import { openCardLine } from '../index.ts';
import type { CardLine } from '../index.ts';

type Hear = (event: { source: unknown; data: unknown }) => void;

const hearers = new Set<Hear>();

vi.stubGlobal('addEventListener', (_: string, hear: Hear) => hearers.add(hear));
vi.stubGlobal('removeEventListener', (_: string, hear: Hear) =>
  hearers.delete(hear),
);

const windowNamed = (name: string) => {
  const self = {
    name,
    other: null as unknown,
    postMessage: (data: unknown) =>
      queueMicrotask(() => {
        for (const hear of hearers) hear({ source: self.other, data });
      }),
  };
  return self;
};

const pair = (answers: Parameters<typeof openCardLine>[1]) => {
  const page = windowNamed('page');
  const chat = windowNamed('chat');
  page.other = chat;
  chat.other = page;
  const inChat = openCardLine(page as unknown as Window, answers);
  const inPage = openCardLine(chat as unknown as Window, {});
  return { inChat, inPage } satisfies Record<string, CardLine>;
};

afterEach(() => hearers.clear());

it('answers what is asked, each by its own question', async () => {
  const { inPage } = pair({ double: ({ of }) => of * 2 });
  expect(
    await Promise.all([
      inPage.ask('double', { of: 1 }),
      inPage.ask('double', { of: 2 }),
    ]),
  ).toEqual([2, 4]);
});

it('says why it could not, and what it does not know', async () => {
  const { inPage } = pair({
    fails: () => Promise.reject(new Error('Ada-Mini is away')),
  });
  await expect(inPage.ask('fails', {})).rejects.toThrow('Ada-Mini is away');
  await expect(inPage.ask('sings', {})).rejects.toThrow('There is no sings');
});

it('tells without an answer, until it is closed', async () => {
  const told = vi.fn();
  const { inPage, inChat } = pair({ size: told });
  inPage.tell('size', { height: 88 });
  await Promise.resolve();
  expect(told).toHaveBeenCalledWith({ height: 88 });
  inChat.close();
  inPage.tell('size', { height: 99 });
  await Promise.resolve();
  expect(told).toHaveBeenCalledTimes(1);
});
