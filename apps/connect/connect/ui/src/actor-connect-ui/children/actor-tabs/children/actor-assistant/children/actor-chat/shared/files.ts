import type { ChatLink } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { reachOf } from '../../../../../../../shared/index.ts';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { ChatShape } from '../shape.ts';

type Self = InstanceOf<typeof ChatShape>;

type Files = Self['model']['files'];

type ShownFile = Files[string];

const AT_ONCE = 100;

const NOT_ASKED: ShownFile = {
  link: null,
  askedWith: null,
  failures: 0,
};

export const withWanted = (files: Files, of: string): Files =>
  of in files ? files : { ...files, [of]: NOT_ASKED };

export const withLinks = (
  files: Files,
  askedWith: string,
  of: ReadonlyArray<string>,
  links: ReadonlyArray<ChatLink | null>,
): Files => ({
  ...files,
  ...Object.fromEntries(
    of.map((one, index) => [
      one,
      {
        link: links[index] ?? null,
        askedWith,
        failures: Math.min(files[one]?.failures ?? 0, 1),
      },
    ]),
  ),
});

export const withFailed = (
  files: Files,
  of: string,
  address: string,
): Files => {
  const file = files[of];
  if (file?.link?.address !== address || file.askedWith === null) return files;
  const failures = file.failures + 1;
  return {
    ...files,
    [of]: {
      ...file,
      failures,
      askedWith: failures === 1 ? null : file.askedWith,
    },
  };
};

export const withLoaded = (
  files: Files,
  of: string,
  address: string,
): Files => {
  const file = files[of];
  return file?.link?.address !== address || file.failures === 0
    ? files
    : { ...files, [of]: { ...file, failures: 0 } };
};

export const withEnded = (files: Files, until: number): Files =>
  Object.fromEntries(
    Object.entries(files).map(([of, file]) => [
      of,
      file.link !== null && file.link.until <= until
        ? { ...file, askedWith: null, failures: 0 }
        : file,
    ]),
  );

export const filesToAsk = ({ model, props }: Pick<Self, 'model' | 'props'>) => {
  const at = reachOf(props);
  if (at === null) return null;
  const of = Object.entries(model.files)
    .filter(([, { askedWith }]) => askedWith !== at.key)
    .map(([one]) => one)
    .slice(0, AT_ONCE);
  return of.length === 0 ? null : { at, of };
};

export const firstEnd = ({ model }: Pick<Self, 'model'>) =>
  Object.values(model.files).reduce<number | null>(
    (first, { link, askedWith }) =>
      link === null || askedWith === null
        ? first
        : Math.min(first ?? link.until, link.until),
    null,
  );

const ENDINGS = {
  picture: /\.(?:png|jpe?g|gif|webp|avif|svg|heic|bmp)$/i,
  video: /\.(?:mp4|webm|mov|m4v|ogv)$/i,
};

const isPicture = (of: string, mediaType: string | undefined) =>
  mediaType === undefined
    ? of.startsWith('picture:') || ENDINGS.picture.test(of)
    : mediaType.startsWith('image/');

const isVideo = (of: string, mediaType: string | undefined) =>
  mediaType === undefined
    ? ENDINGS.video.test(of)
    : mediaType.startsWith('video/');

const lastPart = (of: string) => of.slice(of.lastIndexOf('/') + 1);

export const fileSeen = (
  { files }: Pick<Self['model'], 'files'>,
  of: string,
) => {
  const { link, askedWith, failures } = files[of] ?? NOT_ASKED;
  const isAgain = askedWith === null && failures > 0;
  return {
    kind: isPicture(of, link?.mediaType)
      ? ('picture' as const)
      : isVideo(of, link?.mediaType)
        ? ('video' as const)
        : ('file' as const),
    name: link?.name ?? lastPart(of),
    bytes: link?.bytes ?? null,
    address: isAgain ? null : (link?.address ?? null),
    isGone: link === null && askedWith !== null,
    isBroken: failures > 1,
  };
};
