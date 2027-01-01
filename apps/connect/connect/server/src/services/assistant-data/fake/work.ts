import type { Said } from '../contract/index.ts';

type Data = Said['data'];

const DEEPEST = 3;

const STEPS_OF_AN_AGENT = 6;

const PICTURE_EVERY = 10;

const CARD_EVERY = 25;

const PICTURE =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const used = (
  id: string,
  agent: string | null,
  name: string,
  input: object,
): Data => ({
  type: 'raw',
  record: {
    type: 'assistant',
    parent_tool_use_id: agent,
    message: { content: [{ type: 'tool_use', id, name, input }] },
  },
});

const answered = (
  id: string,
  agent: string | null,
  content: ReadonlyArray<object>,
): Data => ({
  type: 'raw',
  record: {
    type: 'user',
    parent_tool_use_id: agent,
    message: { content: [{ type: 'tool_result', tool_use_id: id, content }] },
  },
});

const words = (text: string) => ({ type: 'text', text });

const ran = (id: string, agent: string | null): ReadonlyArray<Data> => [
  used(id, agent, 'Bash', { command: `look-up ${id}` }),
  answered(id, agent, [words('Found it.')]),
];

const looked = (id: string): ReadonlyArray<Data> => [
  used(id, null, 'Read', { file_path: `/Users/ada/Pictures/${id}.png` }),
  answered(id, null, [
    {
      type: 'image',
      source: { type: 'base64', media_type: 'image/png', data: PICTURE },
    },
  ]),
];

const showed = (id: string): ReadonlyArray<Data> => [
  used(id, null, 'mcp__connect__todos_show_todos', { todoIds: ['1', '2'] }),
  answered(id, null, [
    words(
      JSON.stringify({
        collection: 'Todos',
        cards: [
          { id: '1', title: 'Buy milk', line: null, picture: null },
          { id: '2', title: 'Call Ben', line: null, picture: null },
        ],
        rows: [
          { id: '1', title: 'Buy milk', isDone: false },
          { id: '2', title: 'Call Ben', isDone: false },
        ],
      }),
    ),
  ]),
];

const delegated = (
  id: string,
  parent: string | null,
  deeper: number,
): ReadonlyArray<Data> => [
  used(id, parent, 'Agent', {
    description: `Look into ${id}`,
    prompt: `Find all there is about ${id}.`,
    subagent_type: 'general-purpose',
  }),
  ...Array.from({ length: STEPS_OF_AN_AGENT }, (_, at) =>
    ran(`${id}-${at}`, id),
  ).flat(),
  ...(deeper > 0 ? delegated(`${id}-in`, id, deeper - 1) : []),
  {
    type: 'text',
    block: `${id}-said`,
    channel: 'text',
    agent: id,
    offset: 0,
    text: `All there is about ${id}.`,
  },
  answered(id, parent, [words(`All there is about ${id}.`)]),
];

const shareOf = (all: number, turns: number, turn: number) =>
  Math.floor((all * (turn + 1)) / turns) - Math.floor((all * turn) / turns);

export const workOf =
  ({
    turns,
    steps,
    agents,
  }: {
    readonly turns: number;
    readonly steps: number;
    readonly agents: number;
  }) =>
  (turn: number): ReadonlyArray<Data> => {
    if (steps === 0 && agents === 0) return [];
    const groups = Math.ceil(agents / DEEPEST);
    const begun = Math.floor((groups * turn) / turns);
    const group = `topic-${begun + 1}`;
    const deeper = Math.min(DEEPEST, agents - begun * DEEPEST) - 1;
    return [
      ...Array.from({ length: shareOf(steps, turns, turn) }, (_, at) =>
        ran(`step-${turn}-${at}`, null),
      ).flat(),
      ...(turn % PICTURE_EVERY === 0 ? looked(`picture-${turn}`) : []),
      ...(turn % CARD_EVERY === 0 ? showed(`card-${turn}`) : []),
      ...(shareOf(groups, turns, turn) > 0
        ? delegated(group, null, deeper)
        : []),
    ];
  };
