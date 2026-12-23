import { rowsTogether, shownComputers } from '@kestack/connect-sdk/ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import { youtubeId } from '../../../server/rpc/library/contract/index.ts';
import type { ToolSeen } from '../../../server/rpc/library/contract/index.ts';
import type { LibraryShape } from '../shape.ts';
import { toolMissing } from './video.ts';
import type { Place, VideoRow } from './video.ts';
import { FIRST_SETTINGS } from './words.ts';

type Seen = Pick<InstanceOf<typeof LibraryShape>, 'data' | 'state'>;

type Opened = Pick<InstanceOf<typeof LibraryShape>, 'data' | 'model'>;

export interface Shelved {
  readonly computer: Place;
  readonly row: VideoRow;
}

export const changeFailed = (
  error:
    | { readonly _tag: 'Refused'; readonly why: string }
    | { readonly _tag: 'ReplicaMutationError'; readonly message: string },
) => ({
  _tag: 'ChangeFailed' as const,
  why: error._tag === 'Refused' ? error.why : error.message,
});

export const videoRows = ({
  data,
}: Pick<Seen, 'data'>): {
  readonly rows: ReadonlyArray<Shelved>;
  readonly status: 'loading' | 'away' | 'ready';
} => {
  const { rows, status } = rowsTogether(data.videos.value);
  return {
    status,
    rows: rows.toSorted((one, other) =>
      other.row.addedAt.localeCompare(one.row.addedAt),
    ),
  };
};

export const picturedVideos = (seen: Pick<Seen, 'data'>) =>
  videoRows(seen).rows.filter(({ row }) => row.picture !== null);

export const videoKey = ({ computer, row }: Shelved) =>
  `${computer.computerId}/${row.videoId}`;

export const toolsOn = (
  { data }: Pick<Seen, 'data'>,
  computerId: string,
): ReadonlyArray<ToolSeen> => {
  const read = data.tools.value?.find(
    (one) => one.computerId === computerId && one.reachable,
  )?.read;
  return read?._tag === 'Success' ? read.value.tools : [];
};

export const toolsWanted = (seen: Pick<Seen, 'data'>) => {
  const { rows } = videoRows(seen);
  return shownComputers(seen.data.computers.value).flatMap((computer) => {
    const tools = toolsOn(seen, computer.computerId);
    const wanted = new Map(
      rows
        .filter((one) => one.computer.computerId === computer.computerId)
        .flatMap(({ row }) => {
          const missing = toolMissing(row, tools);
          return missing === null ? [] : [[missing.tool, missing] as const];
        }),
    );
    return [...wanted.values()].map((tool) => ({ computer, tool }));
  });
};

export const showsComputers = ({ data }: Pick<Seen, 'data'>) =>
  shownComputers(data.computers.value).length > 1;

export const places = ({ data }: Pick<Seen, 'data'>) =>
  shownComputers(data.computers.value).filter(({ reachable }) => reachable);

const lastChoice = ({ data }: Pick<Seen, 'data'>) => {
  const read = data.last.value;
  return read._tag === 'Pending' ? null : (read.value ?? null);
};

export const placeForNew = (seen: Seen): string | null => {
  const open = places(seen);
  const [only] = open;
  if (open.length === 1 && only !== undefined) return only.computerId;
  const picked =
    (seen.state._tag === 'Adding' ? seen.state.computerId : null) ??
    lastChoice(seen)?.computerId;
  return (
    open.find(({ computerId }) => computerId === picked)?.computerId ?? null
  );
};

export const settingsForNew = (seen: Seen) =>
  (seen.state._tag === 'Adding' ? seen.state.settings : null) ??
  lastChoice(seen)?.settings ??
  FIRST_SETTINGS;

export const linkProblem = (
  { data }: Pick<Seen, 'data'>,
  link: string,
  computerId: string,
) => {
  if (link.trim() === '') return 'Paste a YouTube link first.';
  const id = youtubeId(link);
  if (id === null)
    return 'That isn’t a link to a YouTube video. Copy it from the video’s Share button.';
  return videoRows({ data }).rows.some(
    ({ computer, row }) =>
      computer.computerId === computerId && row.youtubeId === id,
  )
    ? 'This video is in your Library already.'
    : null;
};

export const openedVideo = ({ data, model }: Opened) =>
  videoRows({ data }).rows.filter(
    ({ computer, row }) =>
      computer.computerId === model.opened?.computerId &&
      row.videoId === model.opened.videoId,
  );

export const awayLine = ({ data }: Pick<Seen, 'data'>) =>
  `${new Intl.ListFormat('en').format(
    shownComputers(data.computers.value).map(({ name }) => name),
  )} can’t be reached`;

export const hasNoComputer = ({ data }: Pick<Seen, 'data'>) =>
  data.computers.value?.all.length === 0;
