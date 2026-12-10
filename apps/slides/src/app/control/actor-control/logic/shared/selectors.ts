import type { InstanceOf } from '@kestack/kabuki/types';
import type { Watched } from '../../../../services/show-link/contract/index.ts';
import type { SourceInfo } from '../../../../services/sources/contract/index.ts';
import type { ControlShape } from './shape.ts';

export const isWatched = (watched: ReadonlyArray<Watched>, id: string) =>
  watched.some((each) => each.id === id);

export const liveId = ({ state }: InstanceOf<typeof ControlShape>) =>
  state._tag === 'Playing' && state.report?.showing._tag === 'Live'
    ? state.report.showing.id
    : null;

export const currentSlide = ({
  model,
  state,
}: InstanceOf<typeof ControlShape>) =>
  state._tag === 'Playing' ? (state.report?.slide ?? 0) : model.preview;

export const summary = ({ model }: InstanceOf<typeof ControlShape>) =>
  [
    model.deck === null ? 'No slides' : `${model.slides.length} slides`,
    `${model.watched.length} window${model.watched.length === 1 ? '' : 's'}`,
  ].join(' · ');

export const unwatchedSources = ({
  model,
}: InstanceOf<typeof ControlShape>) => {
  if (model.sources === null) return null;
  const groups = new Map<string, Array<SourceInfo>>();
  for (const source of model.sources) {
    if (isWatched(model.watched, source.id)) continue;
    groups.set(source.app, [...(groups.get(source.app) ?? []), source]);
  }
  return [...groups.entries()]
    .map(([app, sources]) => ({ app, sources }))
    .sort((a, b) => a.app.localeCompare(b.app));
};

export const watchedSources = ({ model }: InstanceOf<typeof ControlShape>) =>
  model.watched.map((each) => ({
    ...each,
    source: model.sources?.find((source) => source.id === each.id) ?? null,
  }));

export const selectedWindow = ({ model }: InstanceOf<typeof ControlShape>) => {
  const watched = model.watched.find((each) => each.id === model.selected);
  if (watched === undefined) return null;
  const source = model.sources?.find((each) => each.id === watched.id) ?? null;
  return {
    ...watched,
    source,
    open: model.sources === null || source !== null,
  };
};

export const stageMenu = (self: InstanceOf<typeof ControlShape>) => {
  const { model, state } = self;
  const showing =
    state._tag === 'Playing' && state.report?.showing._tag === 'Live'
      ? state.report.showing.id
      : state._tag === 'Playing' && state.report?.showing._tag === 'Waiting'
        ? ''
        : null;
  const windows = watchedSources(self)
    .filter((each) => each.source !== null)
    .map((each) => ({
      id: each.id,
      label: each.title ? `${each.app} — ${each.title}` : each.app,
    }));
  return {
    onTop: model.onTop,
    follow: model.follow,
    showing,
    choices: [
      ...(model.deck === null ? [] : [{ id: null, label: 'Slides' }]),
      ...windows,
    ],
  };
};
