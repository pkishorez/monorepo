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
  answeringOf,
  busyKey,
  botShownOf,
  type BotsShape,
  canSaveOf,
  type Change,
  defaultModelOf,
  type Draft,
  draftComputerOf,
  draftOfBot,
  linkOf,
  sessionShownOf,
  statusOn,
  whereOf,
  without,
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
    missed: [],
  },
});

const withoutForm = ({ model }: Data) =>
  model.missed.filter(
    ({ change }) => change._tag !== 'Save' && change._tag !== 'Star',
  );

const started = (data: Data, computer: string, change: Change) => {
  const missed = without(data.model.missed, computer, change);
  return change._tag === 'Send'
    ? without(missed, computer, { _tag: 'Stop', session: change.session })
    : missed;
};

const asking = (data: Data, computer: string, change: Change) => ({
  missed: started(data, computer, change),
  busy: [
    ...data.model.busy.filter((each) => each !== busyKey(change)),
    busyKey(change),
  ],
});

const settled = (data: Data, change: Change) =>
  data.model.busy.filter((each) => each !== busyKey(change));

const drafted = (data: Data, edit: Partial<Draft>) => ({
  model: {
    draft: { ...data.model.draft, ...edit },
    missed: withoutForm(data),
  },
});

type Sent = Exclude<Change, { _tag: 'Save' | 'Star' }>;

const commandOf = (computer: string, change: Sent) => {
  switch (change._tag) {
    case 'Remove':
      return remove({ computer, change });
    case 'Run':
      return run({ computer, change });
    case 'Send':
      return send({ computer, change });
    case 'Stop':
      return stop({ computer, change });
    case 'Answer':
      return answer({ computer, change });
  }
};

const sending = (data: Data, computer: string, change: Sent) =>
  !whereOf(data, computer).online || data.model.busy.includes(busyKey(change))
    ? null
    : {
        model: asking(data, computer, change),
        command: commandOf(computer, change),
      };

const appsWith = (
  data: Data,
  plugin: string,
  edit: (pick: Draft['apps'][number]) => Draft['apps'][number],
) =>
  data.model.draft.apps.map((pick) =>
    pick.plugin === plugin ? edit(pick) : pick,
  );

const shown = (page: Data['model']['page']) => ({
  model: { page, message: '' },
});

const atBot = (data: Data, computer: string, id: string) => ({
  page: { _tag: 'Bot' as const, computer, id },
  message: linkOf(data)?.url ?? '',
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
      missed: withoutForm(data),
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
            missed: withoutForm(data),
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
      model: asking(data, computer, { _tag: 'Save' }),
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
    if (bot === null) return {};
    const sent = sending(data, bot.computer, { _tag: 'Remove', id: bot.id });
    return sent === null
      ? {}
      : { ...sent, model: { ...sent.model, page: { _tag: 'Bots' } } };
  },
  RunAsked: (_, data) => {
    const bot = botShownOf(data);
    return bot === null
      ? {}
      : (sending(data, bot.computer, {
          _tag: 'Run',
          bot: bot.id,
          message: null,
          link: null,
        }) ?? {});
  },
  MessageDrafted: ({ text }) => ({ model: { message: text } }),
  SendAsked: (_, data) => {
    const text = data.model.message.trim();
    if (text === '') return {};
    const session = sessionShownOf(data);
    const bot = botShownOf(data);
    const sent =
      session !== null
        ? session.state === 'running'
          ? null
          : sending(data, session.computer, {
              _tag: 'Send',
              session: session.id,
              text,
            })
        : bot !== null
          ? sending(data, bot.computer, {
              _tag: 'Run',
              bot: bot.id,
              message: text,
              link: linkOf(data)?.id ?? null,
            })
          : null;
    return sent === null
      ? {}
      : { ...sent, model: { ...sent.model, message: '' } };
  },
  StopAsked: (_, data) => {
    const session = sessionShownOf(data);
    return session === null
      ? {}
      : (sending(data, session.computer, {
          _tag: 'Stop',
          session: session.id,
        }) ?? {});
  },
  Answered: ({ computer, approval, approve }, data) =>
    answeringOf(data, approval) !== null
      ? {}
      : (sending(data, computer, { _tag: 'Answer', approval, approve }) ?? {}),
  ChangeRetried: ({ computer, change }, data) =>
    change._tag === 'Save' || change._tag === 'Star'
      ? {}
      : (sending(data, computer, change) ?? {}),
  Dropped: ({ computer, change }, data) => ({
    model: { missed: without(data.model.missed, computer, change) },
  }),
  LinkShared: ({ id, url }, data) =>
    data.model.shared.some((each) => each.id === id)
      ? {}
      : {
          model: {
            shared: [...data.model.shared, { id, url }],
            page: { _tag: 'Bots' },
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
    return {
      model: { missed: withoutForm(data) },
      command: favourites({ computer, models }),
    };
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
  Ended: ({ change }, data) => ({ model: { busy: settled(data, change) } }),
  Failed: ({ computer, change, why }, data) => ({
    model: {
      busy: settled(data, change),
      missed: [
        ...without(data.model.missed, computer, change),
        { computer, change, why },
      ],
    },
  }),
};
