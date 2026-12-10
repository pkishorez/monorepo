import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  answer,
  dropLink,
  favourites,
  remove,
  run,
  save,
  send,
  stop,
} from './commands.ts';
import {
  answerKey,
  answeringOf,
  botShownOf,
  type BotsShape,
  canSaveOf,
  defaultModelOf,
  type Draft,
  draftComputerOf,
  draftOfBot,
  linkOf,
  sessionShownOf,
  statusOn,
} from './shared/index.ts';

type Data = InstanceOf<typeof BotsShape>;

const EMPTY: Draft = {
  computer: null,
  name: '',
  instructions: '',
  model: '',
  apps: [],
  web: { search: false, fetch: false },
  schedule: null,
};

export const init: InitOf<typeof BotsShape> = () => ({
  model: {
    page: { _tag: 'Inbox' },
    seen: [],
    draft: EMPTY,
    message: '',
    shared: [],
    busy: [],
    problem: null,
  },
});

const busy = (data: Data, key: string) => [
  ...data.model.busy.filter((each) => each !== key),
  key,
];

const drafted = (data: Data, edit: Partial<Draft>) => ({
  model: { draft: { ...data.model.draft, ...edit }, problem: null },
});

const appsWith = (
  data: Data,
  plugin: string,
  edit: (pick: Draft['apps'][number]) => Draft['apps'][number],
) =>
  data.model.draft.apps.map((pick) =>
    pick.plugin === plugin ? edit(pick) : pick,
  );

const shown = (page: Data['model']['page']) => ({
  model: { page, message: '', problem: null },
});

const atBot = (data: Data, computer: string, id: string) => ({
  page: { _tag: 'Bot' as const, computer, id },
  message: linkOf(data)?.url ?? '',
  problem: null,
});

export const updates: UpdatesOf<typeof BotsShape> = {
  InboxShown: () => shown({ _tag: 'Inbox' }),
  BotsShown: () => shown({ _tag: 'Bots' }),
  BotOpened: ({ computer, id }, data) => ({ model: atBot(data, computer, id) }),
  SessionOpened: ({ computer, id }) => shown({ _tag: 'Session', computer, id }),
  BackAsked: (_, data) => {
    const page = data.model.page;
    if (page._tag === 'Session') {
      const session = sessionShownOf(data);
      return session === null
        ? shown({ _tag: 'Inbox' })
        : shown({ _tag: 'Bot', computer: page.computer, id: session.bot });
    }
    if (page._tag === 'Editor' && page.id !== null && page.computer !== null)
      return shown({ _tag: 'Bot', computer: page.computer, id: page.id });
    return shown({ _tag: 'Bots' });
  },
  NewBotAsked: (_, data) => ({
    model: {
      page: { _tag: 'Editor', computer: null, id: null },
      draft: {
        ...EMPTY,
        computer: draftComputerOf({
          ...data,
          model: { ...data.model, draft: EMPTY },
        }),
      },
      problem: null,
    },
  }),
  EditAsked: (_, data) => {
    const bot = botShownOf(data);
    return bot === null
      ? {}
      : {
          model: {
            page: { _tag: 'Editor', computer: bot.computer, id: bot.id },
            draft: draftOfBot(bot),
            problem: null,
          },
        };
  },
  NameDrafted: ({ name }, data) => drafted(data, { name }),
  InstructionsDrafted: ({ instructions }, data) =>
    drafted(data, { instructions }),
  ComputerChosen: ({ computer }, data) =>
    drafted(data, { computer, model: '' }),
  AppTicked: ({ plugin, ticked }, data) =>
    drafted(data, {
      apps: ticked
        ? [
            ...data.model.draft.apps.filter((pick) => pick.plugin !== plugin),
            { plugin, computers: null, ask: true },
          ]
        : data.model.draft.apps.filter((pick) => pick.plugin !== plugin),
    }),
  AppComputersChosen: ({ plugin, computers }, data) =>
    drafted(data, {
      apps: appsWith(data, plugin, (pick) => ({
        ...pick,
        computers:
          computers === null || computers.length === 0 ? null : computers,
      })),
    }),
  AppAskChosen: ({ plugin, ask }, data) =>
    drafted(data, {
      apps: appsWith(data, plugin, (pick) => ({ ...pick, ask })),
    }),
  ModelChosen: ({ model }, data) => drafted(data, { model }),
  WebChosen: ({ search, fetch }, data) =>
    drafted(data, { web: { search, fetch } }),
  ScheduleChosen: ({ schedule }, data) => drafted(data, { schedule }),
  SaveAsked: (_, data) => {
    const computer = draftComputerOf(data);
    const page = data.model.page;
    if (computer === null || page._tag !== 'Editor' || !canSaveOf(data))
      return {};
    const draft = data.model.draft;
    return {
      model: { busy: busy(data, 'save'), problem: null },
      command: save({
        computer,
        id: page.id,
        name: draft.name.trim(),
        instructions: draft.instructions.trim(),
        model:
          draft.model === ''
            ? defaultModelOf(data, computer) || 'default'
            : draft.model,
        apps: draft.apps,
        web: draft.web,
        schedule: draft.schedule,
      }),
    };
  },
  RemoveAsked: (_, data) => {
    const bot = botShownOf(data);
    return bot === null
      ? {}
      : {
          model: { page: { _tag: 'Bots' }, problem: null },
          command: remove({ computer: bot.computer, id: bot.id }),
        };
  },
  RunAsked: (_, data) => {
    const bot = botShownOf(data);
    return bot === null || data.model.busy.includes('run')
      ? {}
      : {
          model: { busy: busy(data, 'run'), problem: null },
          command: run({
            computer: bot.computer,
            bot: bot.id,
            message: null,
            link: null,
          }),
        };
  },
  MessageDrafted: ({ text }) => ({ model: { message: text } }),
  SendAsked: (_, data) => {
    const text = data.model.message.trim();
    if (text === '') return {};
    const session = sessionShownOf(data);
    if (session !== null)
      return session.state === 'running'
        ? {}
        : {
            model: { message: '', busy: busy(data, 'send'), problem: null },
            command: send({
              computer: session.computer,
              session: session.id,
              text,
            }),
          };
    const bot = botShownOf(data);
    return bot === null || data.model.busy.includes('run')
      ? {}
      : {
          model: { message: '', busy: busy(data, 'run'), problem: null },
          command: run({
            computer: bot.computer,
            bot: bot.id,
            message: text,
            link: linkOf(data)?.id ?? null,
          }),
        };
  },
  StopAsked: (_, data) => {
    const session = sessionShownOf(data);
    return session === null
      ? {}
      : {
          model: { busy: busy(data, 'stop') },
          command: stop({ computer: session.computer, session: session.id }),
        };
  },
  Answered: ({ computer, approval, approve }, data) =>
    answeringOf(data, approval) !== null
      ? {}
      : {
          model: {
            busy: busy(data, answerKey(approval, approve)),
            problem: null,
          },
          command: answer({ computer, approval, approve }),
        },
  LinkShared: ({ id, url }, data) =>
    data.model.shared.some((each) => each.id === id)
      ? {}
      : {
          model: {
            shared: [...data.model.shared, { id, url }],
            page: { _tag: 'Bots' },
            problem: null,
          },
        },
  LinkDropped: ({ id }, data) => ({
    model: { shared: data.model.shared.filter((each) => each.id !== id) },
    command: dropLink({ link: id }),
  }),
  FavouriteToggled: ({ computer, model }, data) => {
    const status = statusOn(data, computer);
    if (status === null) return {};
    const models = status.favourites.includes(model)
      ? status.favourites.filter((each) => each !== model)
      : [...status.favourites, model];
    return { command: favourites({ computer, models }) };
  },
  Seen: (seen, data) => ({
    model: {
      seen: [
        ...data.model.seen.filter(({ computer }) => computer !== seen.computer),
        seen,
      ],
    },
  }),
  Starred: ({ computer, status }, data) => ({
    model: {
      seen: data.model.seen.map((seen) =>
        seen.computer === computer ? { ...seen, status } : seen,
      ),
    },
  }),
  Saved: ({ computer, id }, data) => ({
    model: {
      busy: data.model.busy.filter((each) => each !== 'save'),
      ...atBot(data, computer, id),
      draft: EMPTY,
    },
  }),
  Started: ({ computer, id, link }, data) => ({
    model: {
      shared: data.model.shared.filter((each) => each.id !== link),
      busy: data.model.busy.filter((each) => each !== 'run'),
      page: { _tag: 'Session', computer, id },
      message: '',
    },
  }),
  Ended: ({ key, failed }, data) => ({
    model: {
      busy: data.model.busy.filter((each) => each !== key),
      problem: failed,
    },
  }),
};
