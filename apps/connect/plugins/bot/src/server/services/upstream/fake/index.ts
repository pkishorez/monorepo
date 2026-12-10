import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import {
  type Called,
  type Tool,
  Upstream,
  UpstreamAway,
} from '../contract/index.ts';

const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
});

const App = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
  on: Schema.Array(Schema.String),
});

const Item = Schema.Struct({
  computer: Schema.String,
  id: Schema.String,
  title: Schema.String,
});

const Call = Schema.Struct({
  tool: Schema.String,
  computer: Schema.String,
  args: Schema.String,
});

export const Cloud = Schema.Struct({
  computers: Schema.Array(Computer),
  apps: Schema.Array(App),
  videos: Schema.Array(Item),
  todos: Schema.Array(Item),
  calls: Schema.Array(Call),
  away: Schema.Boolean,
});
type Cloud = typeof Cloud.Type;

export const CLOUD: Cloud = {
  computers: [
    { id: 'mini', name: 'Mac mini', online: true },
    { id: 'air', name: 'MacBook Air', online: true },
  ],
  apps: [
    { name: 'video', title: 'Video', on: ['mini', 'air'] },
    { name: 'todos', title: 'Todos', on: ['mini', 'air'] },
    { name: 'bot', title: 'Bot', on: ['mini', 'air'] },
  ],
  videos: [
    { computer: 'mini', id: 'v-keynote', title: 'The keynote, full length' },
    { computer: 'mini', id: 'v-cats', title: 'Cats being cats' },
    { computer: 'air', id: 'v-trip', title: 'Our trip to Lisbon' },
  ],
  todos: [{ computer: 'mini', id: 't-milk', title: 'Buy milk' }],
  calls: [],
  away: false,
};

interface Action {
  readonly app: 'video' | 'todos';
  readonly tool: string;
  readonly about: string;
  readonly hints: NonNullable<Tool['annotations']>;
  readonly input: Readonly<Record<string, unknown>>;
  readonly required: ReadonlyArray<string>;
}

const ID = { type: 'string', description: 'Its id, as the list gives it.' };

const ACTIONS: ReadonlyArray<Action> = [
  {
    app: 'video',
    tool: 'list_videos',
    about: 'Every video saved on this Computer.',
    hints: { readOnlyHint: true, destructiveHint: false },
    input: {},
    required: [],
  },
  {
    app: 'video',
    tool: 'save_video',
    about: 'Saves a video link on this Computer to download.',
    hints: { readOnlyHint: false, destructiveHint: false },
    input: { url: { type: 'string', description: 'The link.' } },
    required: ['url'],
  },
  {
    app: 'video',
    tool: 'remove_video',
    about: 'Removes a video for good and deletes its file.',
    hints: { readOnlyHint: false, destructiveHint: true },
    input: { id: ID },
    required: ['id'],
  },
  {
    app: 'todos',
    tool: 'list_todos',
    about: 'Every to-do on this Computer.',
    hints: { readOnlyHint: true, destructiveHint: false },
    input: {},
    required: [],
  },
  {
    app: 'todos',
    tool: 'add_todo',
    about: 'Adds a to-do to this Computer.',
    hints: { readOnlyHint: false, destructiveHint: false },
    input: { title: { type: 'string', description: 'What to do.' } },
    required: ['title'],
  },
  {
    app: 'todos',
    tool: 'remove_todo',
    about: 'Removes a to-do for good.',
    hints: { readOnlyHint: false, destructiveHint: true },
    input: { id: ID },
    required: ['id'],
  },
];

const spotsOf = (cloud: Cloud, app: string) => {
  const on = cloud.apps.find(({ name }) => name === app)?.on ?? [];
  return cloud.computers.filter(({ id }) => on.includes(id));
};

const toolOf = (cloud: Cloud, action: Action): Tool => {
  const spots = spotsOf(cloud, action.app);
  return {
    name: `${action.app}__${action.tool}`,
    description: action.about,
    annotations: action.hints,
    inputSchema: {
      type: 'object',
      properties: {
        ...action.input,
        [Upstream.COMPUTER]: {
          type: 'string',
          enum: spots.map(({ id }) => id),
          description: `The id of the Computer to run it on: ${spots.map(({ id, name }) => `${id} (${name})`).join(', ')}.`,
        },
      },
      required: [
        ...action.required,
        ...(spots.length > 1 ? [Upstream.COMPUTER] : []),
      ],
    },
  };
};

const text = (value: unknown, isError = false): Called => ({
  content: [{ type: 'text', text: JSON.stringify(value) }],
  structuredContent: value,
  ...(isError ? { isError } : {}),
});

const refused = (why: string): Called => ({
  content: [{ type: 'text', text: why }],
  isError: true,
});

const picked = (cloud: Cloud, app: string, given: unknown) => {
  const spots = spotsOf(cloud, app);
  if (typeof given === 'string')
    return spots.find(({ id }) => id === given) ?? null;
  const online = spots.filter(({ online }) => online);
  return online.length === 1 ? online[0]! : null;
};

const answered = (
  cloud: Cloud,
  action: Action,
  computer: string,
  args: Readonly<Record<string, unknown>>,
): { readonly cloud: Cloud; readonly called: Called } => {
  const mine = (list: Cloud['videos']) =>
    list.filter((item) => item.computer === computer);
  const call = {
    tool: `${action.app}__${action.tool}`,
    computer,
    args: JSON.stringify(args),
  };
  const logged = { ...cloud, calls: [...cloud.calls, call] };
  const id = String(args['id'] ?? '');
  switch (action.tool) {
    case 'list_videos':
      return { cloud: logged, called: text({ videos: mine(cloud.videos) }) };
    case 'list_todos':
      return { cloud: logged, called: text({ todos: mine(cloud.todos) }) };
    case 'save_video': {
      const video = {
        computer,
        id: `v-${cloud.videos.length + 1}`,
        title: String(args['url'] ?? ''),
      };
      return {
        cloud: { ...logged, videos: [...cloud.videos, video] },
        called: text(video),
      };
    }
    case 'add_todo': {
      const todo = {
        computer,
        id: `t-${cloud.todos.length + 1}`,
        title: String(args['title'] ?? ''),
      };
      return {
        cloud: { ...logged, todos: [...cloud.todos, todo] },
        called: text(todo),
      };
    }
    case 'remove_video':
      return mine(cloud.videos).some((video) => video.id === id)
        ? {
            cloud: {
              ...logged,
              videos: cloud.videos.filter((video) => video.id !== id),
            },
            called: text({ removed: id }),
          }
        : { cloud: logged, called: refused(`There is no video ${id}.`) };
    default:
      return mine(cloud.todos).some((todo) => todo.id === id)
        ? {
            cloud: {
              ...logged,
              todos: cloud.todos.filter((todo) => todo.id !== id),
            },
            called: text({ removed: id }),
          }
        : { cloud: logged, called: refused(`There is no to-do ${id}.`) };
  }
};

const awayIf = (cloud: Cloud) =>
  cloud.away
    ? Effect.fail(new UpstreamAway({ why: 'Connect could not be reached' }))
    : Effect.void;

export const storeOf = <S>(
  ref: SubscriptionRef.SubscriptionRef<S>,
  cloudOf: (state: S) => Cloud,
  withCloud: (state: S, cloud: Cloud) => S,
): CloudStore => ({
  get: Effect.map(SubscriptionRef.get(ref), cloudOf),
  set: (cloud) =>
    SubscriptionRef.update(ref, (state) => withCloud(state, cloud)),
});

export const cloudStore = (ref: SubscriptionRef.SubscriptionRef<Cloud>) =>
  storeOf(
    ref,
    (cloud) => cloud,
    (_, cloud) => cloud,
  );

export const fakeUpstream = (store: CloudStore) =>
  Layer.succeed(
    Upstream,
    Upstream.of({
      tools: Effect.gen(function* () {
        const cloud = yield* store.get;
        yield* awayIf(cloud);
        return ACTIONS.filter((action) =>
          spotsOf(cloud, action.app).some(({ online }) => online),
        ).map((action) => toolOf(cloud, action));
      }),
      computers: Effect.gen(function* () {
        const cloud = yield* store.get;
        yield* awayIf(cloud);
        return cloud.computers.map((computer) => ({
          ...computer,
          apps: cloud.apps
            .filter(({ on }) => on.includes(computer.id))
            .map(({ name, title }) => ({ name, title })),
        }));
      }),
      call: (name, args) =>
        Effect.gen(function* () {
          const cloud = yield* store.get;
          yield* awayIf(cloud);
          const action = ACTIONS.find(
            (each) => `${each.app}__${each.tool}` === name,
          );
          if (action === undefined) return refused(`There is no tool ${name}.`);
          const { [Upstream.COMPUTER]: given, ...rest } = args;
          const spot = picked(cloud, action.app, given);
          if (spot === null)
            return refused(
              `Pass ${Upstream.COMPUTER} as one of the Computers running ${action.app}.`,
            );
          if (!spot.online) return refused(`${spot.name} is offline.`);
          const { cloud: after, called } = answered(
            cloud,
            action,
            spot.id,
            rest,
          );
          yield* store.set(after);
          return called;
        }),
    }),
  );

export interface CloudStore {
  readonly get: Effect.Effect<Cloud>;
  readonly set: (cloud: Cloud) => Effect.Effect<void>;
}
