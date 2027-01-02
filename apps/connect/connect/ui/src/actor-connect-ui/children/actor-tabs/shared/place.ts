import { Array, Schema } from 'effect';
import { Thing } from '@kestack/connect-contracts/connect-ui/for-app-ui';

export const ThingOrNone = Schema.NullOr(Thing).annotate({
  examples: [
    { collection: 'Todos', id: 'milk', computerId: 'ada-macbook' },
    null,
  ],
});

export const AssistantPlace = Schema.TaggedStruct('Assistant', {
  computerId: Schema.NullOr(Schema.String),
  chatId: Schema.NullOr(Schema.String),
  drawer: Schema.NullOr(Schema.Literals(['Model', 'Apps'])),
  agents: Schema.optionalKey(Schema.NonEmptyArray(Schema.String)),
  inArchive: Schema.optionalKey(Schema.Literal(true)),
});

export const Place = Schema.Union([
  Schema.TaggedStruct('Computers', {}),
  Schema.TaggedStruct('Settings', {}),
  Schema.TaggedStruct('Computer', { computerId: Schema.String }),
  Schema.TaggedStruct('Agent', {
    computerId: Schema.String,
    agent: Schema.String,
  }),
  Schema.TaggedStruct('Models', {
    computerId: Schema.String,
    agent: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct('AppSettings', {
    computerId: Schema.String,
    app: Schema.String,
  }),
  AssistantPlace,
  Schema.TaggedStruct('OpenApp', {
    app: Schema.String,
    thing: ThingOrNone,
  }),
]).annotate({
  examples: [
    { _tag: 'Computers' },
    { _tag: 'Settings' },
    { _tag: 'Computer', computerId: 'ada-macbook' },
    { _tag: 'Agent', computerId: 'ada-macbook', agent: 'claude' },
    { _tag: 'Models', computerId: 'ada-macbook', agent: null },
    { _tag: 'Models', computerId: 'ada-macbook', agent: 'claude' },
    { _tag: 'AppSettings', computerId: 'ada-macbook', app: 'todos' },
    {
      _tag: 'Assistant',
      computerId: null,
      chatId: null,
      drawer: null,
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: null,
      drawer: null,
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: 'a-chat',
      drawer: null,
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: 'a-chat',
      drawer: 'Model',
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: 'a-chat',
      drawer: null,
      agents: ['an-agent', 'one-it-asked'],
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: null,
      drawer: null,
      inArchive: true,
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: 'a-chat',
      drawer: null,
      inArchive: true,
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: null,
      drawer: 'Model',
    },
    {
      _tag: 'Assistant',
      computerId: 'ada-macbook',
      chatId: null,
      drawer: 'Apps',
    },
    { _tag: 'OpenApp', app: 'todos', thing: null },
    {
      _tag: 'OpenApp',
      app: 'todos',
      thing: { collection: 'Todos', id: 'milk', computerId: 'ada-macbook' },
    },
  ],
});

export type Place = typeof Place.Type;

export const Went = Schema.Struct({ to: Place }).annotate({
  title: 'Go to',
  description:
    'Shows the Computers page, one Computer, one of its accounts, its models with those of one account first, the settings of one of its Apps, Connect’s own settings, the Assistant on a Computer, its archive, or a chat in either, what an agent in that chat did and the agents that one asked in turn, the drawer with the model that chat or a new one uses or the Apps it may use, or an App, perhaps on one thing of it.',
});

export const withAgents = (agents: ReadonlyArray<string>) =>
  Array.isReadonlyArrayNonEmpty(agents) ? { agents } : {};

export const within = (inArchive: boolean) =>
  inArchive ? ({ inArchive } as const) : {};

export const placeAbove = (at: Place): Place => {
  if (at._tag === 'Models' && at.agent !== null)
    return { _tag: 'Agent', computerId: at.computerId, agent: at.agent };
  if (at._tag === 'Agent' || at._tag === 'Models' || at._tag === 'AppSettings')
    return { _tag: 'Computer', computerId: at.computerId };
  if (at._tag === 'Assistant' && at.drawer === 'Apps')
    return { ...at, drawer: 'Model' };
  if (at._tag === 'Assistant' && at.drawer !== null)
    return { ...at, drawer: null };
  if (at._tag === 'Assistant' && at.agents !== undefined) {
    const { agents, ...chat } = at;
    return { ...chat, ...withAgents(agents.slice(0, -1)) };
  }
  if (at._tag === 'Assistant' && at.chatId !== null)
    return { ...at, chatId: null };
  if (at._tag === 'Assistant' && at.inArchive === true) {
    const { inArchive: _, ...chats } = at;
    return chats;
  }
  if (at._tag === 'OpenApp' && at.thing !== null) return { ...at, thing: null };
  return { _tag: 'Computers' };
};
