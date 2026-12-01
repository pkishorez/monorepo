import { Router } from '@kestack/kabuki/routing';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { atOf, PluginUi } from '@kestack/connect/plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import type { Tab } from '../../../logic/shared/index.ts';
import { prefer, remember, remove, resume, stop } from './commands.ts';
import {
  oneVideoOf,
  type Place,
  type VideoScreenShape,
} from './shared/index.ts';
import {
  phaseOf,
  tabOf,
  watchedOf,
  writableOf,
} from './shared/selectors/index.ts';

type Data = InstanceOf<typeof VideoScreenShape>;

const START: Place = {
  time: 0,
  following: true,
  transcriptRow: 0,
  cutsRow: 0,
};

const placeOf = (data: Data): Place => {
  const saved = watchedOf(data);
  return saved === null
    ? START
    : {
        time: saved.time,
        following: saved.following,
        transcriptRow: saved.transcriptRow,
        cutsRow: saved.cutsRow,
      };
};

const isMoved = (data: Data, next: Place) => {
  if (watchedOf(data) === null) return true;
  const saved = placeOf(data);
  return (
    next.time !== saved.time ||
    next.following !== saved.following ||
    next.transcriptRow !== saved.transcriptRow ||
    next.cutsRow !== saved.cutsRow
  );
};

const keep = (data: Data, place: Place, tab: Tab) =>
  remember({ ...oneVideoOf(data), ...place, tab });

const listRoute = PluginUi.route(VideoPlugin);

const canWrite = (data: Data) => writableOf(data) && data.model.busy === null;

export const init: InitOf<typeof VideoScreenShape> = ({ key, id }) => ({
  model: {
    key,
    id,
    tab: null,
    filter: null,
    playing: null,
    sheet: 'none',
    busy: null,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof VideoScreenShape> = {
  TabChanged: ({ tab }, data) => ({
    model: { tab },
    command: keep(data, placeOf(data), tab),
  }),
  FilterChanged: ({ filter }) => ({ model: { filter } }),
  CutOpened: ({ n }) => ({ model: { playing: n } }),
  CutClosed: () => ({ model: { playing: null } }),
  CutMoved: ({ n }) => ({ model: { playing: n } }),
  LayoutChanged: ({ layout }) => ({ command: prefer({ layout }) }),
  PlayerChanged: ({ speed, volume, muted }) => ({
    command: prefer({ speed, volume, muted }),
  }),
  PlaceKept: (place, data) =>
    isMoved(data, place) ? { command: keep(data, place, tabOf(data)) } : {},
  Remembered: () => ({}),
  StopAsked: (_, data) =>
    canWrite(data) && phaseOf(data) === 'Working'
      ? {
          model: { busy: 'stop', problem: null },
          command: stop(oneVideoOf(data)),
        }
      : {},
  ResumeAsked: (_, data) => {
    const phase = phaseOf(data);
    return canWrite(data) && (phase === 'Stopped' || phase === 'Failed')
      ? {
          model: { busy: 'resume', problem: null },
          command: resume(oneVideoOf(data)),
        }
      : {};
  },
  DeleteAsked: (_, { model }) =>
    model.busy === 'remove'
      ? {}
      : { model: { sheet: 'delete', problem: null } },
  DeleteConfirmed: (_, data) =>
    canWrite(data) && data.model.sheet === 'delete'
      ? {
          model: { busy: 'remove', problem: null },
          command: remove(oneVideoOf(data)),
        }
      : {},
  SheetClosed: (_, { model }) => ({
    model: {
      sheet: 'none',
      problem: model.busy === 'remove' ? model.problem : null,
    },
  }),
  ProblemDismissed: () => ({ model: { problem: null } }),
  Ended: ({ action, failed }) =>
    action === 'remove' && failed === null
      ? { model: { sheet: 'none' }, command: Router.backTo(listRoute) }
      : { model: { busy: null, problem: failed } },
  StatusAsked: (_, { model }) => ({
    command: PluginUi.status(VideoPlugin, atOf(model.key)),
  }),
  UpAsked: () => ({ command: Router.replace(listRoute) }),
};
