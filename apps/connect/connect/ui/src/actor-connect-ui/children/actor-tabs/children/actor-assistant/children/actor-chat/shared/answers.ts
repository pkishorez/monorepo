import type { ChatItem, Reply } from '@kestack/ai-toolkit/projection';

export type QuestionItem = Extract<ChatItem, { readonly type: 'question' }>;

export interface GivenAnswer {
  readonly reply: Reply;
  readonly notSent: string | null;
}

const HIDDEN = '••••';

interface Answer {
  readonly label: string;
  readonly more?: string | undefined;
}

export const answersTo = (
  { id, choices, secret }: QuestionItem['question']['items'][number],
  reply: Reply,
): ReadonlyArray<Answer> => {
  const { choices: picked = [], text = '' } = reply?.[id] ?? {};
  if (secret)
    return picked.length + text.length === 0 ? [] : [{ label: HIDDEN }];
  return [
    ...picked.map((one) => {
      const choice = choices.find((each) => each.id === one);
      return { label: choice?.label ?? one, more: choice?.description };
    }),
    ...(text === '' ? [] : [{ label: text }]),
  ];
};
