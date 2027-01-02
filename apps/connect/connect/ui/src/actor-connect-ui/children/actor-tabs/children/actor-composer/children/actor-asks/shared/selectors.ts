import type { Reply } from '@kestack/ai-toolkit/projection';
import type { Word } from '@kestack/plugin-voice';
import type { InstanceOf } from '@kestack/kabuki/types';
import { appName } from '../../../../../shared/index.ts';
import { joined, textOf } from '../../../shared/index.ts';
import type { AsksShape, Draft, Picks } from '../shape.ts';

type Self = InstanceOf<typeof AsksShape>;

type Now = Pick<Self, 'props' | 'model'>;

type Drafts = Self['model']['drafts'];

export type Ask = Self['props']['asks'][number];

type Item = Extract<Ask, { _tag: 'Question' }>['question']['items'][number];

interface Which {
  readonly askId: string;
  readonly itemId: string;
}

const NEW: Draft = { at: null, picks: {} };

const NOTHING: Picks = { choices: [], text: '' };

export const askNow = ({ props }: Pick<Self, 'props'>): Ask | null =>
  props.asks[0] ?? null;

const isAnswered = ({ choices, text }: Picks) =>
  choices.length > 0 || text.trim() !== '';

export const isRecording = ({ state }: Pick<Self, 'state'>) =>
  state._tag === 'Starting' ||
  state._tag === 'Talking' ||
  state._tag === 'Finishing';

export const isOver = (self: Pick<Self, 'props' | 'state'>) =>
  (self.state._tag === 'Starting' || self.state._tag === 'Talking') &&
  (!self.props.isShown || askNow(self)?.askId !== self.state.askId);

export const isSmall = (now: Now) =>
  now.model.small !== null && now.model.small === askNow(now)?.askId;

const itemIn = (now: Now, { askId, itemId }: Which): Item | null => {
  const ask = askNow(now);
  return ask?._tag === 'Question' && ask.askId === askId
    ? (ask.question.items.find(({ id }) => id === itemId) ?? null)
    : null;
};

const picksIn = (drafts: Drafts, { askId, itemId }: Which) =>
  drafts[askId]?.picks[itemId] ?? NOTHING;

const withPicks = (drafts: Drafts, which: Which, picks: Picks): Drafts => {
  const draft = drafts[which.askId] ?? NEW;
  return {
    ...drafts,
    [which.askId]: {
      ...draft,
      picks: { ...draft.picks, [which.itemId]: picks },
    },
  };
};

export const withShown = (
  drafts: Drafts,
  { askId, itemId }: Which,
): Drafts => ({
  ...drafts,
  [askId]: { ...(drafts[askId] ?? NEW), at: itemId },
});

export const withPicked = (
  now: Now,
  { choiceId, ...which }: Which & { readonly choiceId: string },
): Drafts => {
  const { drafts } = now.model;
  const item = itemIn(now, which);
  if (item?.choices.some(({ id }) => id === choiceId) !== true) return drafts;
  const before = picksIn(drafts, which);
  const others = before.choices.filter((one) => one !== choiceId);
  return withPicks(
    drafts,
    which,
    item.multiple
      ? {
          ...before,
          choices:
            others.length < before.choices.length
              ? others
              : [...others, choiceId],
        }
      : { choices: [choiceId], text: '' },
  );
};

export const withText = (now: Now, which: Which, text: string): Drafts => {
  const { drafts } = now.model;
  const item = itemIn(now, which);
  return item === null
    ? drafts
    : withPicks(drafts, which, {
        choices:
          item.multiple || text === '' ? picksIn(drafts, which).choices : [],
        text,
      });
};

export const withWords = (
  { state, ...now }: Now & { readonly state: Which },
  words: ReadonlyArray<Word>,
): Drafts => {
  const said = textOf(words);
  const { text } = picksIn(now.model.drafts, state);
  return said === ''
    ? now.model.drafts
    : withText(now, state, joined(text, said));
};

export const sayable = (now: Now, which: Which) =>
  now.props.hasMicrophone && itemIn(now, which)?.secret === false;

export const replyNow = (now: Now): Reply => {
  const ask = askNow(now);
  if (ask?._tag !== 'Question') return null;
  const answered = ask.question.items.flatMap(({ id }) => {
    const picks = picksIn(now.model.drafts, { askId: ask.askId, itemId: id });
    if (!isAnswered(picks)) return [];
    const text = picks.text.trim();
    return [
      [
        id,
        { choices: picks.choices, ...(text === '' ? {} : { text }) },
      ] as const,
    ];
  });
  return answered.length === 0 ? null : Object.fromEntries(answered);
};

const ownWordsFor = ({ choices, other, multiple, text }: Item) => {
  if (choices.length === 0) return { label: text, hint: 'Your answer…' };
  return other
    ? {
        label: 'Your own answer',
        hint: multiple ? 'Anything else…' : 'Something else…',
      }
    : null;
};

const listed = (numbers: ReadonlyArray<number>) =>
  numbers.length < 2
    ? numbers.join('')
    : `${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;

const missedLine = (numbers: ReadonlyArray<number>) =>
  numbers.length === 1
    ? `Question ${listed(numbers)} has no answer yet`
    : `Questions ${listed(numbers)} have no answer yet`;

const sendLabel = (answered: number, count: number) => {
  if (answered === count) return 'Send';
  if (answered > 0) return 'Send anyway';
  return count === 1 ? 'Skip' : 'Skip all';
};

export const questionNow = (now: Now) => {
  const ask = askNow(now);
  if (ask?._tag !== 'Question') return null;
  const { askId, question } = ask;
  const pages = question.items.map((item) => {
    const picks = picksIn(now.model.drafts, { askId, itemId: item.id });
    return {
      item,
      picks,
      ownWords: ownWordsFor(item),
      isAnswered: isAnswered(picks),
    };
  });
  const at = Math.max(
    0,
    pages.findIndex(({ item }) => item.id === now.model.drafts[askId]?.at),
  );
  const count = pages.length;
  const isLast = at >= count - 1;
  const answered = pages.filter((page) => page.isAnswered).length;
  const missed = isLast
    ? pages.flatMap((page, index) =>
        page.isAnswered || index === at ? [] : [index],
      )
    : [];
  const idAt = (index: number) => pages[index]?.item.id ?? null;
  return {
    askId,
    title: question.title,
    detail: question.detail ?? null,
    pages,
    at,
    count,
    answered,
    shown: pages[at] ?? null,
    before: idAt(at - 1),
    next: idAt(at + 1),
    missed:
      missed[0] === undefined
        ? null
        : {
            line: missedLine(missed.map((index) => index + 1)),
            number: missed[0] + 1,
            itemId: idAt(missed[0]) ?? '',
          },
    send:
      isLast || answered === count
        ? { label: sendLabel(answered, count), isMain: answered === count }
        : null,
  };
};

export type QuestionNow = NonNullable<ReturnType<typeof questionNow>>;

const WAITING = 'Waiting for you';

const decisionLine = (
  ask: Exclude<Ask, { _tag: 'Question' }>,
  apps: Self['props']['apps'],
) => {
  if (ask._tag === 'AddApp')
    return { top: 'Add this App?', words: `Add ${ask.app.name}?` };
  const on = ask.computer === null ? '' : ` on ${ask.computer}`;
  return { top: `From ${appName(apps, ask.app)}${on}`, words: ask.question };
};

export const lineNow = (now: Now) => {
  const ask = askNow(now);
  if (ask === null) return null;
  const question = questionNow(now);
  if (ask._tag !== 'Question' || question === null) {
    const line =
      ask._tag === 'Question'
        ? { top: '', words: ask.question.title }
        : decisionLine(ask, now.props.apps);
    return { ...line, label: line.words, waiting: WAITING };
  }
  const { at, count, answered, title, shown } = question;
  return {
    label: title,
    words: shown?.item.text ?? title,
    top: count === 1 ? 'Question' : `Question ${at + 1} of ${count}`,
    waiting:
      count === 1 ? WAITING : `${WAITING} · ${answered} of ${count} answered`,
  };
};

const listening = (preparing: number | null) =>
  preparing === null
    ? 'Listening…'
    : `Listening… Getting ready to write, ${Math.round(preparing * 100)}%`;

export const sayingNow = (
  { state }: Pick<Self, 'state'>,
  { askId, itemId }: Which,
) => {
  if (!('talkId' in state) || state.askId !== askId || state.itemId !== itemId)
    return null;
  const isHearing = state._tag === 'Talking';
  return {
    talkId: isHearing ? state.talkId : null,
    sure: 'words' in state ? textOf(state.words) : '',
    draft: 'draft' in state ? textOf(state.draft) : '',
    waiting: isHearing
      ? listening(state.preparing)
      : state._tag === 'Starting'
        ? 'Starting…'
        : 'Writing it down…',
    isEnding: state._tag === 'Finishing',
  };
};

export type Saying = NonNullable<ReturnType<typeof sayingNow>>;
