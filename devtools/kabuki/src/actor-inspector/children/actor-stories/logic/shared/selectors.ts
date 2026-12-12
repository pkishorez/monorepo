import type { InstanceOf } from '@kestack/kabuki/types';
import type { Last, Mark, Row, StoriesShape } from './shape.ts';

type Data = InstanceOf<typeof StoriesShape>;

const NOT_PLAYED = 'not played';

export const hasStories = ({ model }: Data): boolean =>
  model.stories !== null && model.stories.length > 0;

export const pathTo = (
  stories: ReadonlyArray<{
    readonly id: string;
    readonly parent: string | null;
  }> | null,
  id: string,
): ReadonlyArray<string> => {
  const parents = new Map(
    (stories ?? []).map((story) => [story.id, story.parent]),
  );
  const path: Array<string> = [];
  for (let at: string | null | undefined = id; at; at = parents.get(at))
    path.unshift(at);
  return path;
};

const lastId = ({ model }: Data) =>
  model.playing ?? model.report?.id ?? model.refusal?.id ?? null;

const markOf = ({ model }: Data, id: string): Mark => {
  if (model.playing === id) return 'playing';
  if (!Object.hasOwn(model.passed, id)) return 'unplayed';
  return model.passed[id] ? 'passed' : 'failed';
};

export const rowsOf = (data: Data): ReadonlyArray<Row> => {
  const stories = data.model.stories ?? [];
  const last = lastId(data);
  const open = new Set(data.model.open);
  const next = new Map<string, number>();
  for (const { parent } of stories)
    if (parent !== null) next.set(parent, (next.get(parent) ?? 0) + 1);
  const sentences = new Map<string, string>();
  const shown = new Set<string>();
  const rows: Array<Row> = [];
  for (const { id, name, depth, parent } of stories) {
    const above = parent === null ? undefined : sentences.get(parent);
    const sentence = above === undefined ? name : `${above}, then ${name}`;
    sentences.set(id, sentence);
    if (parent !== null && !(shown.has(parent) && open.has(parent))) continue;
    shown.add(id);
    rows.push({
      id,
      name,
      sentence,
      depth,
      mark: markOf(data, id),
      last: id === last,
      next: next.get(id) ?? 0,
      open: open.has(id),
    });
  }
  return rows;
};

const stepMark = (ok: boolean, reason: string | undefined): Mark =>
  ok ? 'passed' : reason === NOT_PLAYED ? 'unplayed' : 'failed';

export const lastOf = ({ model }: Data): Last | null => {
  if (model.playing !== null) {
    const names = new Map((model.stories ?? []).map((s) => [s.id, s.name]));
    return {
      id: model.playing,
      playing: true,
      ok: false,
      stories: pathTo(model.stories, model.playing).map((id) => ({
        id,
        name: names.get(id) ?? id,
        mark: 'unplayed',
        expect: 'none',
        steps: [],
      })),
      reason: null,
    };
  }
  if (model.refusal !== null)
    return {
      id: model.refusal.id,
      playing: false,
      ok: false,
      stories: [],
      reason: model.refusal.reason,
    };
  const { report } = model;
  if (report === null) return null;
  const { failure } = report;
  const failedAt =
    failure === null
      ? report.stories.length
      : report.stories.findIndex(({ id }) => id === failure.story);
  return {
    id: report.id,
    playing: false,
    ok: report.ok,
    stories: report.stories.map((story, at) => ({
      id: story.id,
      name: story.name,
      expect: story.expect,
      mark: at < failedAt ? 'passed' : at === failedAt ? 'failed' : 'unplayed',
      steps: story.steps.map(({ label, ok, reason }) => {
        const mark = stepMark(ok, reason);
        return mark === 'failed' && reason !== undefined
          ? { label, mark, reason }
          : { label, mark };
      }),
    })),
    reason: failure === null || failure.step !== null ? null : failure.reason,
  };
};
