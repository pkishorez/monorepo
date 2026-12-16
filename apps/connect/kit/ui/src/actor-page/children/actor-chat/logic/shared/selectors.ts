import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type ChatEvent,
  type ChatInfo,
  type ChoicesComputer,
  type HeldRisk,
  type ModelChoice,
  sameModel,
  type ToolInput,
} from '@kestack/connect-plugin-contract/shared';
import type { CardLoad, ChatShape, Link, Pick } from './shape.js';

type Data = InstanceOf<typeof ChatShape>;

type Model = Data['model'];

type Seen = {
  readonly model: Model;
  readonly state: Data['state'];
  readonly data: Data['data'];
};

export type Line =
  | { readonly _tag: 'Said'; readonly key: string; readonly text: string }
  | {
      readonly _tag: 'Reply';
      readonly key: string;
      readonly text: string;
    }
  | { readonly _tag: 'Noted'; readonly key: string; readonly text: string }
  | {
      readonly _tag: 'Held';
      readonly key: string;
      readonly approval: string;
      readonly action: string;
      readonly input: ToolInput;
      readonly risk: HeldRisk;
      readonly answer: 'approved' | 'declined' | null;
    }
  | { readonly _tag: 'Failed'; readonly key: string; readonly why: string }
  | { readonly _tag: 'Doing'; readonly key: string; readonly text: string };

const ends = (event: ChatEvent) =>
  event._tag === 'Ended' || event._tag === 'Failed';

export const sameLink = (one: Link | null, other: Link | null) =>
  one !== null &&
  other !== null &&
  one.computer === other.computer &&
  one.chat === other.chat;

export const linkKeyOf = ({ computer, chat }: Link) => `${computer}\n${chat}`;

const logOf = ({ model, data }: Seen) =>
  model.current === null || data.log.status === 'changing'
    ? null
    : data.log.value;

const NONE: ReadonlyArray<ChatEvent> = [];

const NO_CHATS: ReadonlyArray<ChatInfo> = [];

export const chatsOf = ({ data }: Seen): ReadonlyArray<ChatInfo> => {
  const list = data.chats.value;
  return list === null || list._tag === 'Pending'
    ? NO_CHATS
    : (list.value?.chats ?? NO_CHATS);
};

export const choicesOf = ({
  data,
}: Seen): ReadonlyArray<ChoicesComputer> | null => {
  const choices = data.choices.value;
  if (choices === null || choices._tag === 'Pending') return null;
  return choices.value?.computers ?? [];
};

export const agentsAwayOf = ({ data }: Seen): string | null => {
  const choices = data.choices.value;
  return choices?._tag === 'Failure' && choices.value === null
    ? choices.error.message
    : null;
};

export const eventsOf = (data: Seen): ReadonlyArray<ChatEvent> => {
  const log = logOf(data);
  return log === null || log._tag === 'Pending'
    ? NONE
    : (log.value?.map(({ event }) => event) ?? NONE);
};

export const saidOf = (data: Seen) =>
  eventsOf(data).filter(({ _tag }) => _tag === 'Prompted').length;

export const endsOf = (data: Seen) => eventsOf(data).filter(ends).length;

const unreachedOf = (data: Seen): string | null => {
  const log = logOf(data);
  return log?._tag === 'Failure' ? log.error.message : null;
};

export const startedOf = (data: Seen) => {
  const started = eventsOf(data).find((event) => event._tag === 'Started');
  return started?._tag === 'Started' ? started : null;
};

export const runningOf = (data: Seen): boolean => {
  const { model } = data;
  if (data.state._tag === 'Starting' || data.state._tag === 'Sending')
    return true;
  if (model.current === null) return false;
  const last = eventsOf(data).at(-1);
  return last !== undefined && !ends(last);
};

const toolInUse = (events: ReadonlyArray<ChatEvent>): string | null => {
  const open = new Map<string, string>();
  for (const event of events) {
    if (event._tag !== 'ToolUse') continue;
    if (event.state === 'running') open.set(event.call, event.title);
    else open.delete(event.call);
  }
  return [...open.values()].at(-1) ?? null;
};

const words = (name: string) => name.replace(/[_-]+/g, ' ').trim();

export const actionText = (action: string) => {
  const said = words(action);
  return said === '' ? action : said[0]!.toUpperCase() + said.slice(1);
};

export const doingOf = (data: Seen): string | null => {
  if (!runningOf(data) || unreachedOf(data) !== null) return null;
  const tool = toolInUse(eventsOf(data));
  if (tool !== null) return `Using ${words(tool)}`;
  return 'Thinking';
};

const placed = (before: string, at: number, text: string) =>
  at >= before.length
    ? before + text
    : before.slice(0, at) + text + before.slice(at + text.length);

interface Building {
  readonly lines: Array<Line>;
  readonly blocks: Map<string, number>;
  readonly answers: Map<string, boolean>;
}

const answersOf = (events: ReadonlyArray<ChatEvent>) =>
  new Map(
    events.flatMap((event) =>
      event._tag === 'ApprovalAnswered'
        ? [[event.approval, event.approved] as const]
        : [],
    ),
  );

const add = (building: Building, event: ChatEvent, at: number) => {
  const { lines, blocks, answers } = building;
  switch (event._tag) {
    case 'Prompted':
      lines.push({ _tag: 'Said', key: `said-${at}`, text: event.text });
      return;
    case 'Text': {
      if (event.channel !== 'text') return;
      const index = blocks.get(event.block);
      if (index === undefined) {
        blocks.set(event.block, lines.length);
        lines.push({
          _tag: 'Reply',
          key: `reply-${event.block}`,
          text: placed('', event.offset, event.text),
        });
        return;
      }
      const line = lines[index]!;
      if (line._tag === 'Reply')
        lines[index] = {
          ...line,
          text: placed(line.text, event.offset, event.text),
        };
      return;
    }
    case 'Noted':
      lines.push({ _tag: 'Noted', key: `noted-${at}`, text: event.text });
      return;
    case 'ApprovalHeld': {
      const answer = answers.get(event.approval);
      lines.push({
        _tag: 'Held',
        key: `held-${event.approval}`,
        approval: event.approval,
        action: event.action,
        input: event.input,
        risk: event.risk,
        answer: answer === undefined ? null : answer ? 'approved' : 'declined',
      });
      return;
    }
    case 'Failed':
      lines.push({ _tag: 'Failed', key: `failed-${at}`, why: event.why });
      return;
    default:
      return;
  }
};

export const linesOf = (data: Seen): ReadonlyArray<Line> => {
  const events = eventsOf(data);
  const { state } = data;
  const pending =
    state._tag === 'Starting' || state._tag === 'Sending' ? state.text : null;
  const refused = state._tag === 'Refused' ? state.why : null;
  const building: Building = {
    lines: [],
    blocks: new Map(),
    answers: answersOf(events),
  };
  events.forEach((event, at) => add(building, event, at));
  const { lines } = building;
  const heard = state._tag === 'Sending' && saidOf(data) > state.said;
  if (pending !== null && !heard)
    lines.push({ _tag: 'Said', key: 'said-pending', text: pending });
  const doing = doingOf(data);
  if (doing !== null) lines.push({ _tag: 'Doing', key: 'doing', text: doing });
  const unreached = unreachedOf(data);
  if (unreached !== null && refused === null)
    lines.push(
      events.length === 0
        ? { _tag: 'Failed', key: 'unreached', why: unreached }
        : {
            _tag: 'Noted',
            key: 'unreached',
            text: `Can’t reach ${nameOf(data, data.model.current!.computer)}. Trying again…`,
          },
    );
  if (refused !== null)
    lines.push({ _tag: 'Failed', key: 'refused', why: refused });
  return lines;
};

export const pinnedOf = (lines: ReadonlyArray<Line>): string | null =>
  lines.findLast((line) => line._tag === 'Said')?.key ?? null;

export interface Held {
  readonly approval: string;
  readonly action: string;
  readonly input: ToolInput;
  readonly risk: HeldRisk;
}

export const heldOf = (data: Seen): ReadonlyArray<Held> => {
  const events = eventsOf(data);
  const answers = answersOf(events);
  return events.flatMap((event) =>
    event._tag === 'ApprovalHeld' && !answers.has(event.approval)
      ? [
          {
            approval: event.approval,
            action: event.action,
            input: event.input,
            risk: event.risk,
          },
        ]
      : [],
  );
};

export const riskOf = (data: Seen, approval: string): HeldRisk | null => {
  const held = eventsOf(data).find(
    (event) => event._tag === 'ApprovalHeld' && event.approval === approval,
  );
  return held?._tag === 'ApprovalHeld' ? held.risk : null;
};

export interface CardWanted {
  readonly approval: string;
  readonly action: string;
  readonly input: ToolInput;
  readonly computer: string;
}

export const cardKeysOf = (
  data: Seen,
  loads: (action: string) => boolean,
): ReadonlyArray<string> => {
  const computer = startedOf(data)?.target ?? data.model.current?.computer;
  if (computer === undefined) return [];
  return heldOf(data)
    .filter(
      ({ approval, action }) =>
        loads(action) && !(approval in data.model.cards),
    )
    .map(({ approval, action, input }) =>
      JSON.stringify({ approval, action, input, computer }),
    );
};

export const cardWantedOf = (key: string): CardWanted =>
  JSON.parse(key) as CardWanted;

export const cardLoadOf = (
  cards: Model['cards'],
  approval: string,
): CardLoad | null => cards[approval] ?? null;

const ready = (computer: ChoicesComputer) =>
  computer.online && !computer.tooOld && computer.models.length > 0;

export const defaultOf = (
  choices: ReadonlyArray<ChoicesComputer> | null,
): Pick | null => {
  const first = choices?.find(ready);
  return first === undefined
    ? null
    : { computer: first.id, model: first.models[0]! };
};

export const choiceOf = (data: Seen): Pick | null => {
  const { model } = data;
  if (model.current !== null) {
    const started = startedOf(data);
    const computer = model.current.computer;
    if (
      model.picked !== null &&
      model.picked.computer === computer &&
      (started === null ||
        started.model.provider === model.picked.model.provider)
    )
      return model.picked;
    if (started !== null) return { computer, model: started.model };
    const asked = model.picked ?? defaultOf(choicesOf(data));
    return asked?.computer === computer ? asked : null;
  }
  const picked = model.picked;
  const choices = choicesOf(data);
  const usable = choices?.find(
    (each) => each.id === picked?.computer && ready(each),
  );
  return picked !== null && usable !== undefined ? picked : defaultOf(choices);
};

export const changedModelOf = (data: Seen): ModelChoice | undefined => {
  const started = startedOf(data);
  const choice = choiceOf(data);
  if (started === null || choice === null) return undefined;
  return sameModel(choice.model, started.model) &&
    choice.model.effort === started.model.effort
    ? undefined
    : choice.model;
};

const PROVIDERS: Readonly<Record<ModelChoice['provider'], string>> = {
  claude: 'Claude',
  codex: 'Codex',
  opencode: 'OpenCode',
  antigravity: 'Antigravity',
};

export const providerText = (provider: ModelChoice['provider']) =>
  PROVIDERS[provider];

const nameOf = (data: Seen, computer: string) =>
  choicesOf(data)?.find(({ id }) => id === computer)?.name ?? computer;

export interface Chip {
  readonly computer: string;
  readonly provider: string;
  readonly model: string;
  readonly text: string;
}

export const chipOf = (data: Seen): Chip | null => {
  const choice = choiceOf(data);
  if (choice === null) return null;
  const computer = nameOf(data, choice.computer);
  const provider = providerText(choice.model.provider);
  return {
    computer,
    provider,
    model: choice.model.model,
    text: `${computer} · ${provider} · ${choice.model.model}`,
  };
};

export interface ModelOption {
  readonly key: string;
  readonly computer: string;
  readonly model: ModelChoice;
  readonly text: string;
}

export interface ModelGroup {
  readonly computer: string;
  readonly name: string;
  readonly options: ReadonlyArray<ModelOption>;
}

export const optionKeyOf = (computer: string, model: ModelChoice) =>
  `${computer}\n${model.provider}\n${model.model}\n${model.effort ?? ''}`;

export const modelGroupsOf = (data: Seen): ReadonlyArray<ModelGroup> => {
  const { model } = data;
  const started = startedOf(data);
  const fixed = model.current === null ? null : model.current.computer;
  return (choicesOf(data) ?? [])
    .filter((computer) => ready(computer))
    .filter(({ id }) => fixed === null || id === fixed)
    .map((computer) => ({
      computer: computer.id,
      name: computer.name,
      options: computer.models
        .filter(
          (each) =>
            started === null || each.provider === started.model.provider,
        )
        .map((each) => ({
          key: optionKeyOf(computer.id, each),
          computer: computer.id,
          model: each,
          text: `${providerText(each.provider)} · ${each.model}${each.effort === undefined ? '' : ` · ${each.effort}`}`,
        })),
    }))
    .filter(({ options }) => options.length > 0);
};

export const chosenKeyOf = (data: Seen): string | null => {
  const choice = choiceOf(data);
  return choice === null ? null : optionKeyOf(choice.computer, choice.model);
};

export const endedOf = (info: ChatInfo) =>
  info.status === 'done' || info.status === 'failed';

export const newestOf = (chats: ReadonlyArray<ChatInfo>): Link | null => {
  const newest = chats[0];
  return newest === undefined || endedOf(newest)
    ? null
    : { computer: newest.computer, chat: newest.id };
};

export interface Listed {
  readonly key: string;
  readonly link: Link;
  readonly title: string;
  readonly open: boolean;
  readonly waiting: boolean;
}

export const listedOf = (data: Seen): ReadonlyArray<Listed> =>
  chatsOf(data).map((info) => {
    const link = { computer: info.computer, chat: info.id };
    return {
      key: linkKeyOf(link),
      link,
      title: info.title ?? 'A Chat',
      open: sameLink(link, data.model.current),
      waiting: info.status === 'waiting',
    };
  });

export const reasonOf = (data: Seen): string | null => {
  if (choicesOf(data) === null || choiceOf(data) !== null) return null;
  return agentsAwayOf(data) ?? 'No agent ready. Turn one on in Settings.';
};

export const newestKeyOf = (data: Seen): string | null => {
  const { model } = data;
  if (model.touched || model.current !== null) return null;
  const newest = newestOf(chatsOf(data));
  return newest === null ? null : linkKeyOf(newest);
};

export const linkOfKey = (key: string): Link => {
  const at = key.indexOf('\n');
  return { computer: key.slice(0, at), chat: key.slice(at + 1) };
};
