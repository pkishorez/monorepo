import { Clock, Effect, Schema } from 'effect';
import type { Context } from 'effect';
import type { AssistantData, ChatRecord, Said } from '../contract/index.ts';
import { workOf } from './work.ts';

export const Past = Schema.Struct({
  chats: Schema.Int,
  messages: Schema.Int,
  steps: Schema.optionalKey(Schema.Int),
  agents: Schema.optionalKey(Schema.Int),
});

const HOUR = 3_600_000;

const MINUTE = 60_000;

const A_MOMENT = 400;

const WANTS = [
  'Plan a trip to',
  'Find a hotel in',
  'Compare trains to',
  'Pack for',
  'Book a table in',
  'Learn a few words for',
  'Check the weather in',
  'Find a museum in',
  'Sum up my notes on',
  'Write a postcard from',
];

const PLACES = [
  'Lisbon',
  'Oslo',
  'Kyoto',
  'Porto',
  'Vienna',
  'Tallinn',
  'Seoul',
  'Ghent',
  'Quito',
  'Hanoi',
];

const titleOf = (at: number) =>
  `${WANTS[at % WANTS.length]} ${PLACES[Math.floor(at / WANTS.length) % PLACES.length]}`;

const turnsOf = (
  chatId: string,
  title: string,
  turns: number,
  saidAt: number,
  work: (turn: number) => ReadonlyArray<Said['data']>,
): ReadonlyArray<Said> =>
  Array.from({ length: turns }, (_, turn): ReadonlyArray<Said> => {
    const run = `${chatId}/${turn}`;
    const at = saidAt - (turns - 1 - turn) * MINUTE;
    const record = (data: Said['data'], index: number): Said => ({
      type: 'record',
      session: chatId,
      run,
      at: at + Math.min(index * A_MOMENT, MINUTE - A_MOMENT),
      harness: 'claude',
      version: null,
      data,
    });
    const did: ReadonlyArray<Said['data']> = [
      {
        type: 'prompted',
        prompt: turn === 0 ? title : `And step ${turn + 1}?`,
        images: [],
      },
      ...work(turn),
      {
        type: 'text',
        block: run,
        channel: 'text',
        agent: null,
        offset: 0,
        text: `Step ${turn + 1} is done.\n\n- It took a moment\n- Nothing is left to do`,
      },
      { type: 'ended', status: 'completed' },
    ];
    return did.map(record);
  }).flat();

export const writePast = (
  { keepChat, say }: Context.Service.Shape<typeof AssistantData>,
  { chats, messages, steps = 0, agents = 0 }: typeof Past.Type,
) =>
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    for (let at = 0; at < chats; at++) {
      const chatId = `past-${at}`;
      const title = titleOf(at);
      const saidAt = now - (at + 1) * HOUR;
      const chat: ChatRecord = {
        chatId,
        list: 'all',
        title,
        agentId: 'claude',
        settings: { model: null, effort: null, speed: null },
        startedAt: saidAt,
        saidAt,
        archivedAt: null,
        removedAt: null,
        prompts: [],
        begun: null,
        session: null,
        problem: null,
        without: [],
      };
      yield* keepChat(chat);
      const turns = at === 0 ? Math.ceil(messages / 2) : 1;
      const work = at === 0 ? workOf({ turns, steps, agents }) : () => [];
      for (const said of turnsOf(chatId, title, turns, saidAt, work))
        yield* say(chatId, said, null);
    }
  });
