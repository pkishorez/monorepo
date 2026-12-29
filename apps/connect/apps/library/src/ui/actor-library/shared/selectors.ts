import {
  computerForNew,
  howIsThing,
  rowsTogether,
  shownComputers,
  thingLine,
} from '@kestack/connect-sdk/ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  FIRST_SETTINGS,
  youtubeId,
} from '../../../server/rpc/library/contract/index.ts';
import type { ToolSeen } from '../../../server/rpc/library/contract/index.ts';
import type { LibraryShape } from '../shape.ts';
import { toolMissing } from './video.ts';
import type { Place, VideoRow } from './video.ts';

type Seen = Pick<InstanceOf<typeof LibraryShape>, 'data' | 'state'>;

type Opened = Pick<InstanceOf<typeof LibraryShape>, 'data' | 'model'>;

export interface Shelved {
  readonly computer: Place;
  readonly row: VideoRow;
}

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
  videoRows(seen).rows.filter(
    ({ row }) => row.picture !== null && row.status._tag !== 'Deleting',
  );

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

export const videoToDelete = ({ data, state }: Seen) =>
  state._tag === 'Deleting'
    ? videoRows({ data }).rows.find(
        ({ computer, row }) =>
          computer.computerId === state.computerId &&
          row.videoId === state.videoId,
      )
    : undefined;

const lastChoice = ({ data }: Pick<Seen, 'data'>) => {
  const read = data.last.value;
  return read._tag === 'Pending' ? null : (read.value ?? null);
};

export const placeForNew = (seen: Seen) =>
  computerForNew(
    seen.data.computers.value,
    (seen.state._tag === 'Adding' ? seen.state.computerId : null) ??
      lastChoice(seen)?.computerId ??
      null,
  );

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

const howIsIt = ({ data }: Pick<Seen, 'data'>) =>
  data.thing.value === null
    ? null
    : howIsThing(
        data.thing.value,
        data.computers.value,
        data.videos.value,
        ({ videoId }) => videoId,
      );

export const thingToOpen = (seen: Pick<Seen, 'data'>) =>
  seen.data.thing.value === null ? [] : [JSON.stringify(seen.data.thing.value)];

export const isThingThere = (seen: Pick<Seen, 'data'>) =>
  howIsIt(seen) === 'there';

export const isThingOpen = ({ data, model }: Opened) =>
  data.thing.value !== null &&
  model.isVideoOpen &&
  model.opened?.computerId === data.thing.value.computerId &&
  model.opened.videoId === data.thing.value.id;

export const problemWithThing = (seen: Pick<Seen, 'data'>) => {
  const thing = seen.data.thing.value;
  const how = howIsIt(seen);
  return thing === null || how === null
    ? null
    : thingLine(how, 'video', thing, seen.data.computers.value);
};

export const hasNoComputer = ({ data }: Pick<Seen, 'data'>) =>
  data.computers.value?.all.length === 0;
