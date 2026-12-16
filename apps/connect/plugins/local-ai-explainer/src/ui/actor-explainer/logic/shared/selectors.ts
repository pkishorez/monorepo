import type { InstanceOf } from '@kestack/kabuki/types';
import type { CatalogItem } from '../../../../actions.ts';
import type { ExplainerShape } from './shape.ts';

type Data = InstanceOf<typeof ExplainerShape>;
export type Job = CatalogItem;
export type Word = readonly [number, string, number];

const rowsOf = <A>(read: {
  readonly value?:
    | {
        readonly _tag: string;
        readonly value?: readonly A[] | null | undefined;
      }
    | undefined;
}): readonly A[] | null => {
  const result = read.value;
  return !result || result._tag === 'Pending' ? null : (result.value ?? []);
};

export const seriesOf = ({ data, model }: Data): readonly Job[] | null =>
  rowsOf<Job>(data.series)?.map((row) => {
    const pending = model.pending.filter(
      (item) => item.id === row.id && item.done !== null,
    );
    if (!pending.length) return row;
    const watched = new Set(row.watched);
    for (const item of pending)
      if (item.done) watched.add(item.lesson);
      else watched.delete(item.lesson);
    return { ...row, watched: [...watched] };
  }) ?? null;

export const setupOf = ({ data }: Data) => rowsOf(data.setup)?.[0] ?? null;

export const folderOf = (self: Data) =>
  (seriesOf(self) ?? []).find((job) => job.id === self.model.folder) ?? null;

export const lessonUrlOf = (self: Data, id: string, lesson: number) =>
  (seriesOf(self) ?? []).find((job) => job.id === id)?.lessons[lesson]?.url ??
  null;

export const watchingOf = (self: Data) => {
  const watching = self.model.watching;
  if (!watching) return null;
  const job = (seriesOf(self) ?? []).find((each) => each.id === watching.id);
  const lesson = job?.lessons[watching.lesson];
  return job && lesson
    ? { job, lesson, index: watching.lesson, watching }
    : null;
};

export const pathOf = (url: string) => url.split('/files/')[1] ?? null;

export const eventsOf = ({ data }: Data, id: string) =>
  [...(rowsOf(data.journal) ?? []), ...(rowsOf(data.positions) ?? [])].filter(
    (row) => row.course === id,
  );

export const positionOf = (self: Data, id: string, lesson: number) =>
  self.model.pending.find(
    (x) => x.id === id && x.lesson === lesson && x.seconds !== null,
  )?.seconds ??
  Number(
    eventsOf(self, id).find((x) => x.kind === 'position' && x.lesson === lesson)
      ?.detail ?? 0,
  );

export const localFile = (self: Data, url: string) => {
  const path = pathOf(url);
  return path === null
    ? undefined
    : self.model.kept.find((row) => row.key === path);
};

export const available = (self: Data, url: string) =>
  self.props.computer.reachable || localFile(self, url)?._tag === 'Kept';

export const time = (n: number) =>
  Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');

export const nextOf = (self: Data, job: Job) => {
  const playable = (i: number) => {
    const url = job.lessons[i]?.url;
    return !!url && !job.watched.includes(i) && available(self, url);
  };
  const waiting = self.model.pending.findLast(
    (x) => x.id === job.id && x.seconds && playable(x.lesson),
  );
  const active = eventsOf(self, job.id).findLast(
    (x) =>
      x.kind === 'position' &&
      positionOf(self, job.id, x.lesson) > 0 &&
      playable(x.lesson),
  );
  return (
    waiting?.lesson ??
    active?.lesson ??
    job.lessons.findIndex((_, i) => playable(i))
  );
};

const lastWatched = (self: Data, id: string) =>
  self.model.pending.findLast((x) => x.seconds !== null)?.id === id
    ? Number.MAX_SAFE_INTEGER
    : (eventsOf(self, id).findLast((x) => x.kind === 'position')?.at ?? 0);

export const continueOf = (self: Data) => {
  const ranked = (seriesOf(self) ?? [])
    .filter((job) => nextOf(self, job) >= 0)
    .map((job) => ({ job, at: lastWatched(self, job.id) }))
    .sort((a, b) => b.at - a.at);
  const first = ranked[0];
  if (!first) return null;
  const index = nextOf(self, first.job);
  const lesson = first.job.lessons[index];
  return lesson?.url ? { job: first.job, index, started: first.at > 0 } : null;
};

const cards = new WeakMap<
  object,
  { style: string; image: string | null; duration: number }
>();

export const cardOf = (self: Data, job: Job, index: number) => {
  const event = eventsOf(self, job.id).findLast(
    (e) => e.kind === 'artifact' && e.lesson === index,
  );
  if (!event) return null;
  const cached = cards.get(event);
  if (cached) return cached;
  try {
    const data = JSON.parse(event.detail);
    const card = {
      style: event.title,
      image:
        typeof data.cover === 'string'
          ? 'data:image/jpeg;base64,' + data.cover
          : null,
      duration:
        typeof data.duration === 'number'
          ? data.duration
          : Array.isArray(data.scenes)
            ? data.scenes.reduce(
                (n: number, s: { frames: number }) =>
                  n + s.frames / (data.fps || 12),
                0,
              )
            : 0,
    };
    cards.set(event, card);
    return card;
  } catch {
    return null;
  }
};

export const resume = (self: Data, job: Job, index: number) => {
  const n = positionOf(self, job.id, index);
  return n > 0 && !job.watched.includes(index)
    ? 'Resume at ' + time(n)
    : 'Play lesson ' + (index + 1);
};

export const captionOf = (self: Data, job: Job) => {
  const made = job.lessons.filter((lesson) => lesson.url).length;
  switch (job.state) {
    case 'ready':
      return job.watched.length >= job.lessons.length
        ? 'All ' + job.lessons.length + ' watched'
        : job.watched.length + ' of ' + job.lessons.length + ' watched';
    case 'failed':
      return (
        'Couldn’t finish · ' + made + ' of ' + job.lessons.length + ' made'
      );
    case 'queued':
      return setupOf(self)?.phase === 'ready'
        ? 'Queued'
        : 'Queued · waits for the video tools';
    case 'working':
      return job.lessons.length
        ? 'Making · ' + made + ' of ' + job.lessons.length + ' made'
        : 'Writing the script';
  }
};

export const lessonLineOf = (self: Data, job: Job, index: number) => {
  const url = job.lessons[index]?.url;
  if (!url)
    return job.state === 'failed'
      ? 'Not made'
      : index === job.lessons.findIndex((lesson) => !lesson.url)
        ? 'Being made'
        : 'Not made yet';
  const seconds = positionOf(self, job.id, index);
  const card = cardOf(self, job, index);
  return [
    job.watched.includes(index)
      ? 'Watched'
      : seconds > 0
        ? 'Resume at ' + time(seconds)
        : card?.duration
          ? time(card.duration)
          : 'Ready',
    localFile(self, url)?._tag === 'Kept' ? 'On this device' : '',
  ]
    .filter(Boolean)
    .join(' · ');
};

export const statusOf = (self: Data) => {
  const { props, model } = self;
  if (!props.computer.reachable)
    return {
      line:
        `${props.computer.trouble?.text ?? `${props.computer.name} is away`}. ` +
        (model.pending.length
          ? 'Your progress is saved here and syncs when it’s back.'
          : 'Lessons on this device still play.'),
      settings: false,
    };
  if (setupOf(self)?.phase === 'failed')
    return {
      line: 'The video tools on ' + props.computer.name + ' need attention.',
      settings: true,
    };
  return null;
};

export const cuesOf = (words: readonly Word[], limit = 13) => {
  const cues: { index: number; start: number; words: Word[] }[] = [];
  for (const [i, word] of words.entries()) {
    const last = cues.at(-1),
      prev = words[i - 1];
    if (
      !last ||
      !prev ||
      word[2] !== prev[2] ||
      last.words.length >= limit ||
      (last.words.length >= Math.min(4, limit) &&
        /[?!.…]["’”]?$/.test(prev[1])) ||
      (last.words.length >= limit - 3 && /[,;:]$/.test(prev[1]))
    ) {
      cues.push({ index: i, start: word[0], words: [word] });
    } else last.words.push(word);
  }
  return cues;
};

export const stamps = (raw: string | undefined): Word[] => {
  if (!raw) return [];
  try {
    const rows = JSON.parse(raw);
    return Array.isArray(rows) &&
      rows.every(
        (w, i) =>
          Array.isArray(w) &&
          Number.isFinite(w[0]) &&
          w[0] >= 0 &&
          (!i || rows[i - 1][0] <= w[0]) &&
          typeof w[1] === 'string' &&
          Number.isInteger(w[2]),
      )
      ? rows
      : [];
  } catch {
    return [];
  }
};

export const timingOf = (self: Data, job: Job, index: number) =>
  eventsOf(self, job.id).findLast(
    (e) => e.kind === 'timing' && e.lesson === index,
  )?.detail;

export const keptOf = (self: Data, job: Job, index: number | null) => {
  const files = job.lessons.flatMap(({ url, title }, i) =>
    url && pathOf(url) !== null && (index === null || i === index)
      ? [{ url, title }]
      : [],
  );
  const entries = files.map((file) => localFile(self, file.url));
  const ready = entries.filter((x) => x?._tag === 'Kept').length;
  const active = entries.find((x) => x?._tag === 'Keeping');
  const failed = entries.find((x) => x?._tag === 'Failed');
  return {
    files,
    all: files.length > 0 && ready === files.length,
    line: active
      ? 'Saving ' +
        ready +
        ' of ' +
        files.length +
        (active.progress !== null
          ? ' · ' + Math.floor(active.progress * 100) + '%'
          : '')
      : failed
        ? failed.why
        : null,
    busy: !!active,
    failed: !!failed,
  };
};
