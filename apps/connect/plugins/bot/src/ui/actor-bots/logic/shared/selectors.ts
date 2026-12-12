import type { InstanceOf } from '@kestack/kabuki/types';
import type { Place } from '@kestack/connect-plugin/ui';
import type {
  ApprovalRow,
  BotRow,
  Model,
  SessionRow,
  Status,
} from '../../../../actions.ts';
import type { AppPick, Schedule } from '../../../../tables.ts';
import type { BotsShape, Change, Draft, Missed, Seen } from './shape.ts';

type Full = InstanceOf<typeof BotsShape>;

type Data = {
  readonly model: Full['model'];
  readonly props?: Full['props'];
  readonly data?: {
    readonly [K in keyof Full['data']]?: {
      readonly value: Full['data'][K]['value'];
    };
  };
};

export interface Where {
  readonly computer: string;
  readonly computerName: string;
  readonly online: boolean;
  readonly trouble: Place['trouble'];
}

export interface ShownBot extends BotRow, Where {}

export interface ShownSession extends SessionRow, Where {
  readonly botName: string;
}

export interface ShownApproval
  extends Omit<ApprovalRow, 'computer' | 'computerName'>, Where {
  readonly target: string | null;
  readonly targetName: string | null;
  readonly botName: string;
  readonly sessionTitle: string;
  readonly inputs: ReadonlyArray<readonly [string, string]>;
}

export interface Problem {
  readonly id: string;
  readonly computer: string;
  readonly text: string;
}

const RECENT = 24 * 60 * 60 * 1000;

const RECENT_MAX = 6;

const WAITING_TOO = 'waiting';

export const placesOf = (data: Data): ReadonlyArray<Place> =>
  data.props?.computers ?? [];

export const computerKeysOf = (data: Data) =>
  placesOf(data).map(({ id }) => id);

export const whereOf = (data: Data, computer: string): Where => {
  const place = placesOf(data).find(({ id }) => id === computer);
  return {
    computer,
    computerName: place?.name ?? 'A Computer',
    online: place?.reachable ?? false,
    trouble: place?.trouble ?? null,
  };
};

const seenAll = (data: Data): ReadonlyArray<Seen> => {
  const keys = computerKeysOf(data);
  return data.model.seen.filter(({ computer }) => keys.includes(computer));
};

export const heardOf = (data: Data) =>
  placesOf(data).every(
    ({ id, reachable }) =>
      !reachable ||
      data.model.seen.some((seen) => seen.computer === id && seen.heard),
  );

export const severalOf = (data: Data) => placesOf(data).length > 1;

export const botsOf = (data: Data): ReadonlyArray<ShownBot> =>
  seenAll(data)
    .flatMap((seen) =>
      seen.bots.map((bot) => ({ ...bot, ...whereOf(data, seen.computer) })),
    )
    .sort((a, b) => a.name.localeCompare(b.name) || a.createdAt - b.createdAt);

const nameOf = (seen: Seen, bot: string) =>
  seen.bots.find(({ id }) => id === bot)?.name ?? 'A bot';

export const sessionsOf = (data: Data): ReadonlyArray<ShownSession> =>
  seenAll(data)
    .flatMap((seen) =>
      seen.sessions.map((session) => ({
        ...session,
        ...whereOf(data, seen.computer),
        botName: nameOf(seen, session.bot),
      })),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);

const SHOUTED = new Set(['id', 'url', 'uri']);

const labelOf = (key: string) => {
  const words = key
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replaceAll(/[_-]+/g, ' ')
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word) => (SHOUTED.has(word) ? word.toUpperCase() : word));
  const [first = '', ...rest] = words;
  return [first.charAt(0).toUpperCase() + first.slice(1), ...rest].join(' ');
};

const inputsOf = (
  input: string,
  named: boolean,
): ReadonlyArray<readonly [string, string]> => {
  try {
    const parsed: unknown = JSON.parse(input);
    if (typeof parsed !== 'object' || parsed === null) return [];
    return Object.entries(parsed)
      .filter(
        ([key]) => key !== 'computer' && !(named && /(^i|I|_i)d$/.test(key)),
      )
      .map(([key, value]) => [
        labelOf(key),
        typeof value === 'string' ? value : JSON.stringify(value),
      ]);
  } catch {
    return [];
  }
};

export const approvalsOf = (data: Data): ReadonlyArray<ShownApproval> =>
  seenAll(data)
    .flatMap((seen) =>
      seen.approvals.map(
        ({ computer: target, computerName: targetName, ...approval }) => ({
          ...approval,
          target,
          targetName,
          ...whereOf(data, seen.computer),
          botName: nameOf(seen, approval.bot),
          sessionTitle:
            seen.sessions.find(({ id }) => id === approval.session)?.title ??
            '',
          inputs: inputsOf(approval.input, approval.about !== null),
        }),
      ),
    )
    .sort((a, b) => a.askedAt - b.askedAt);

export const waitingOf = (data: Data) =>
  approvalsOf(data).filter((approval) => approval.state === 'waiting');

export const inboxOf = (data: Data, now: number) => {
  const sessions = sessionsOf(data);
  return {
    waiting: waitingOf(data),
    running: sessions.filter(({ state }) => state === 'running'),
    finished: sessions
      .filter(
        ({ state, updatedAt }) =>
          state !== 'running' &&
          state !== WAITING_TOO &&
          now - updatedAt < RECENT,
      )
      .slice(0, RECENT_MAX),
  };
};

export const needsYouOf = (data: Data) => waitingOf(data).length;

export const botShownOf = (data: Data): ShownBot | null => {
  const page = data.model.page;
  if (page._tag !== 'Bot' && page._tag !== 'Editor') return null;
  return (
    botsOf(data).find(
      ({ id, computer }) => id === page.id && computer === page.computer,
    ) ?? null
  );
};

export const sessionShownOf = (data: Data): ShownSession | null => {
  const page = data.model.page;
  if (page._tag !== 'Session') return null;
  return (
    sessionsOf(data).find(
      ({ id, computer }) => id === page.id && computer === page.computer,
    ) ?? null
  );
};

export const sessionsOfBot = (data: Data, bot: ShownBot) =>
  sessionsOf(data).filter(
    (session) => session.bot === bot.id && session.computer === bot.computer,
  );

export const approvalsOfSession = (data: Data, session: ShownSession) =>
  approvalsOf(data).filter(
    (approval) =>
      approval.session === session.id && approval.computer === session.computer,
  );

export const botOfSession = (data: Data, session: ShownSession) =>
  botsOf(data).find(
    ({ id, computer }) => id === session.bot && computer === session.computer,
  ) ?? null;

export const statusOn = (data: Data, computer: string): Status | null =>
  data.model.seen.find((seen) => seen.computer === computer)?.status ?? null;

const STATUS_TEXT: Readonly<Record<Status['state'], string>> = {
  ready: '',
  missing: 'Claude Code isn’t installed',
  signedOut: 'Claude Code isn’t signed in',
  broken: 'Claude Code isn’t working',
};

export const problemsOf = (data: Data): ReadonlyArray<Problem> =>
  placesOf(data).flatMap((place) => {
    const status = statusOn(data, place.id);
    if (status === null || status.state === 'ready') return [];
    return [
      {
        id: place.id,
        computer: place.name,
        text: `${STATUS_TEXT[status.state]} on ${place.name}, so its bots can’t run.${status.problem === null ? '' : ` ${status.problem}`}`,
      },
    ];
  });

export const lineOn = (data: Data, computer: string) => {
  const { trouble, computerName } = whereOf(data, computer);
  const status = statusOn(data, computer);
  if (trouble !== null) return trouble;
  return status === null || status.state === 'ready'
    ? computerName
    : { tone: 'failed' as const, text: STATUS_TEXT[status.state] };
};

export const modelsOf = (
  data: Data,
  computer: string | null,
): ReadonlyArray<Model & { readonly starred: boolean }> => {
  const status = computer === null ? null : statusOn(data, computer);
  if (status === null) return [];
  const starred = status.favourites.flatMap((id) =>
    status.models.filter((model) => model.id === id),
  );
  const rest = status.models.filter(
    ({ id }) => !status.favourites.includes(id),
  );
  return [
    ...starred.map((model) => ({ ...model, starred: true })),
    ...rest.map((model) => ({ ...model, starred: false })),
  ];
};

export const defaultModelOf = (data: Data, computer: string | null) =>
  modelsOf(data, computer)[0]?.id ?? '';

export const editingOf = (data: Data) => data.model.page._tag === 'Editor';

export const draftComputerOf = (data: Data): string | null => {
  const draft = data.model.draft;
  if (draft.computer !== null) return draft.computer;
  const places = placesOf(data);
  return (places.find(({ reachable }) => reachable) ?? places[0])?.id ?? null;
};

export interface AppChoice {
  readonly name: string;
  readonly title: string;
  readonly computers: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
  }>;
  readonly pick: AppPick | null;
}

export const appChoicesOf = (data: Data): ReadonlyArray<AppChoice> | null => {
  const catalogue = data.data?.catalogue?.value ?? null;
  if (catalogue === null) return null;
  const titles = new Map<string, string>();
  for (const computer of catalogue.computers)
    for (const app of computer.apps) titles.set(app.name, app.title);
  for (const pick of data.model.draft.apps)
    if (!titles.has(pick.plugin)) titles.set(pick.plugin, pick.plugin);
  return [...titles]
    .map(([name, title]) => ({
      name,
      title,
      computers: catalogue.computers
        .filter((computer) => computer.apps.some((app) => app.name === name))
        .map(({ id, name: label }) => ({ id, name: label })),
      pick: data.model.draft.apps.find(({ plugin }) => plugin === name) ?? null,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
};

export const catalogueProblemOf = (data: Data) =>
  data.data?.catalogue?.value?.problem ?? null;

export const canSaveOf = (data: Data) => {
  const draft = data.model.draft;
  const computer = draftComputerOf(data);
  return (
    draft.name.trim() !== '' &&
    draft.instructions.trim() !== '' &&
    computer !== null &&
    whereOf(data, computer).online &&
    !data.model.busy.includes('save')
  );
};

export const linkOf = (data: Data) => data.model.shared[0] ?? null;

const LINK_MAX = 60;

export const linkText = (url: string) => {
  const plain = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  return plain.length > LINK_MAX ? `${plain.slice(0, LINK_MAX - 1)}…` : plain;
};

export const busyKey = (change: Change) =>
  change._tag === 'Answer'
    ? answerKey(change.approval, change.approve)
    : change._tag.toLowerCase();

const answerKey = (approval: string, approve: boolean) =>
  `${approval}:${approve ? 'approve' : 'decline'}`;

const targetOf = (change: Change) => {
  switch (change._tag) {
    case 'Save':
    case 'Star':
      return change._tag;
    case 'Remove':
      return `bot:${change.id}`;
    case 'Run':
      return `run:${change.bot}:${change.message ?? ''}`;
    case 'Send':
      return `send:${change.session}:${change.text}`;
    case 'Stop':
      return `stop:${change.session}`;
    case 'Answer':
      return `answer:${change.approval}`;
  }
};

export const without = (
  missed: ReadonlyArray<Missed>,
  computer: string,
  change: Change,
) =>
  missed.filter(
    (each) =>
      each.computer !== computer || targetOf(each.change) !== targetOf(change),
  );

export const missedOf = <T extends Change['_tag']>(
  { model }: Data,
  computer: string | null,
  ...tags: ReadonlyArray<T>
) =>
  model.missed.flatMap((each) =>
    (computer === null || each.computer === computer) &&
    tags.some((tag) => tag === each.change._tag)
      ? [{ ...each, change: each.change as Extract<Change, { _tag: T }> }]
      : [],
  );

export const answeringOf = (
  data: Data,
  approval: string,
): 'approve' | 'decline' | null =>
  data.model.busy.includes(answerKey(approval, true))
    ? 'approve'
    : data.model.busy.includes(answerKey(approval, false))
      ? 'decline'
      : null;

export const busyOf = (data: Data, key: string) =>
  data.model.busy.includes(key);

export const messagesOf = (data: Data) => data.data?.messages?.value ?? null;

export const catalogueArgsOf = ({ model }: Pick<Full, 'model'>) => ({
  computer: model.page._tag === 'Editor' ? (model.draft.computer ?? '') : '',
});

export const messagesArgsOf = ({
  model: { page },
  props,
}: Pick<Full, 'model' | 'props'>) =>
  page._tag === 'Session'
    ? {
        computer: page.computer,
        session: page.id,
        reachable: props.computers.some(
          ({ id, reachable }) => id === page.computer && reachable,
        ),
      }
    : { computer: '', session: '', reachable: false };

export const draftOfBot = (bot: ShownBot): Draft => ({
  computer: bot.computer,
  name: bot.name,
  instructions: bot.instructions,
  model: bot.model,
  apps: bot.apps,
  web: bot.web,
  schedule: bot.schedule,
});

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const WEEKDAYS = [1, 2, 3, 4, 5];

export const scheduleText = (schedule: Schedule | null) => {
  if (schedule === null) return 'Runs when you ask';
  const days = [...schedule.days].sort();
  if (days.length === 7) return `Every day at ${schedule.time}`;
  if (days.length === 5 && WEEKDAYS.every((day) => days.includes(day)))
    return `Weekdays at ${schedule.time}`;
  return `${days.map((day) => DAYS[day]).join(', ')} at ${schedule.time}`;
};

export type Line =
  | { readonly kind: 'you'; readonly id: string; readonly text: string }
  | { readonly kind: 'reply'; readonly id: string; readonly text: string }
  | {
      readonly kind: 'tool';
      readonly id: string;
      readonly label: string;
      readonly detail: string | null;
      readonly outcome: 'pending' | 'done' | 'waiting' | 'refused';
      readonly output: string;
    }
  | { readonly kind: 'note'; readonly id: string; readonly text: string }
  | { readonly kind: 'failed'; readonly id: string; readonly text: string };

const APPS = 'mcp__apps__';

const WAITING_PREFIX = 'Waiting for the person';

const sentence = (words: string) => {
  const text = words.replaceAll('_', ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

type MessagePart = NonNullable<
  ReturnType<typeof messagesOf>
>[number]['parts'][number];

type ToolPart = Extract<MessagePart, { readonly type: 'tool' }>;

const toolLine = (part: ToolPart) => {
  if (part.kind === 'mcp') {
    const [app, action] = part.name.replace(APPS, '').split('__');
    return {
      label: sentence(action ?? app ?? part.name),
      detail: action === undefined || app === undefined ? null : sentence(app),
    };
  }
  if (part.kind === 'web')
    return part.query !== undefined
      ? { label: 'Searched the web', detail: part.query }
      : { label: 'Read a page', detail: part.url ?? null };
  return { label: part.title, detail: null };
};

export const transcriptOf = (data: Data): ReadonlyArray<Line> | null => {
  const messages = messagesOf(data);
  if (messages === null) return null;
  const lines: Array<Line> = [];
  const tools = new Map<string, number>();
  const streaming = { key: '', at: -1 };
  for (const message of messages)
    for (const [at, part] of message.parts.entries()) {
      const id = `${message.id}:${at}`;
      if (part.type !== 'chunk') streaming.at = -1;
      if (part.type === 'prompt')
        lines.push({ kind: 'you', id, text: part.text });
      else if (part.type === 'text' && message.agent === null)
        lines.push({ kind: 'reply', id, text: part.text });
      else if (
        part.type === 'chunk' &&
        part.channel === 'text' &&
        message.agent === null
      ) {
        const key = part.stream ?? '';
        const last = streaming.at === -1 ? undefined : lines[streaming.at];
        if (streaming.key === key && last?.kind === 'reply')
          lines[streaming.at] = { ...last, text: last.text + part.text };
        else {
          streaming.key = key;
          streaming.at = lines.length;
          lines.push({ kind: 'reply', id, text: part.text });
        }
      } else if (part.type === 'tool' && part.name !== `${APPS}computers`) {
        tools.set(part.id, lines.length);
        lines.push({
          kind: 'tool',
          id,
          ...toolLine(part),
          outcome: 'pending',
          output: '',
        });
      } else if (part.type === 'result') {
        const index = tools.get(part.call);
        const line = index === undefined ? undefined : lines[index];
        if (index !== undefined && line?.kind === 'tool')
          lines[index] = {
            ...line,
            outcome: !part.error
              ? 'done'
              : part.output.startsWith(WAITING_PREFIX)
                ? 'waiting'
                : 'refused',
            output: part.output,
          };
      } else if (part.type === 'notice')
        lines.push({ kind: 'note', id, text: part.text });
      else if (part.type === 'end' && part.status === 'failed')
        lines.push({
          kind: 'failed',
          id,
          text: part.error ?? 'Claude stopped before it finished.',
        });
      else if (part.type === 'error')
        lines.push({ kind: 'failed', id, text: part.message });
    }
  return lines.filter(
    (line) => line.kind !== 'reply' || line.text.trim() !== '',
  );
};
