import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Found,
  HARNESSES,
  type Harness,
  type HarnessCard,
  type Session,
} from '../../../../contract/index.ts';
import type { OwnRecord } from '../../../db/index.ts';
import type { Turn as Run } from '../../../services/harnesses/contract/index.ts';
import type { CodeShape, Prompt, Turn } from './shape.ts';

type Code = InstanceOf<typeof CodeShape>;

export const wordsOf = ({ text, files }: Prompt) =>
  [
    text,
    ...files.map(({ path, type }) => `Attached file: ${path} (${type})`),
  ].join('\n');

export const runOf = (session: Session, prompt: Prompt): Run => ({
  folder: session.folder,
  text: wordsOf(prompt),
  images: prompt.images,
  settings: session,
});

export const recordOf = ({
  text,
  images,
  files,
  resumed,
}: Prompt): OwnRecord => ({
  type: 'prompt',
  text,
  images: images.map(({ mediaType, data, path }) => ({
    mediaType,
    data,
    path,
  })),
  ...(files.length === 0 ? {} : { files }),
  ...(resumed ? { resumed: true as const } : {}),
});

export const cardsOf = ({ model }: Code): ReadonlyArray<HarnessCard> =>
  HARNESSES.map((harness) => ({
    harness,
    found: model.found[harness].found,
    enabled: model.enabled.includes(harness),
    models: model.found[harness].models,
  }));

export const harnessKeys = () => HARNESSES;

export const harnessOf = (key: string) => key as Harness;

export const turnsOn = (
  { model }: Code,
  harness: string,
): Readonly<Record<string, Turn>> =>
  Object.fromEntries(
    Object.entries(model.turns).filter(([, turn]) => turn.harness === harness),
  );

export const whyNotReady = (found: Found): string | null => {
  switch (found._tag) {
    case 'Ready':
      return null;
    case 'Checking':
      return 'It is still being checked';
    case 'SignedOut':
      return `It is not signed in: run ${found.signIn}`;
    case 'Missing':
      return `It is not installed: ${found.install}`;
    case 'Failed':
      return found.why;
  }
};

export const unready = ({ found }: Code['model'], harness: Harness) => {
  const now = found[harness].found;
  return now._tag === 'Checking' ? null : whyNotReady(now);
};
