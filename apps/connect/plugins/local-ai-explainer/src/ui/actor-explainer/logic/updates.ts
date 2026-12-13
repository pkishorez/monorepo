import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { retry, link, mark, download, review } from './commands.ts';
import { lessonUrlOf, type ExplainerShape } from './shared/index.ts';

export const init: InitOf<typeof ExplainerShape> = () => ({
  model: {
    kept: [],
    pending: [],
    notice: '',
    problem: '',
    folder: null,
    history: false,
    settings: false,
    watching: null,
  },
});

export const updates: UpdatesOf<typeof ExplainerShape> = {
  FilesChanged: ({ files }) => ({ model: { kept: files } }),
  PendingChanged: ({ items }) => ({ model: { pending: items } }),
  Notice: ({ text }) => ({ model: { notice: text } }),
  Position: ({ id, lesson, seconds }, { model }) => ({
    model: {
      pending: [
        ...model.pending.filter(
          (x) => x.seconds === null || x.id !== id || x.lesson !== lesson,
        ),
        { id, lesson, seconds, done: null },
      ],
    },
  }),
  SeriesOpened: ({ id }) => ({
    model: { folder: id, history: false, problem: '', notice: '' },
  }),
  HistoryOpened: (_, { model }) =>
    model.folder ? { model: { history: true } } : {},
  SettingsOpened: () => ({ model: { settings: true } }),
  BackPressed: (_, { model }) => ({
    model: model.history
      ? { history: false }
      : model.folder
        ? { folder: null, problem: '', notice: '' }
        : { settings: false },
  }),
  LessonOpened: ({ id, lesson }, self) => {
    const url = lessonUrlOf(self, id, lesson);
    return url === null
      ? {}
      : {
          model: {
            watching: {
              id,
              lesson,
              url,
              src: '',
              minimized: false,
              problem: '',
              retry: null,
            },
          },
          command: link({ computer: self.props.computer.id, url }),
        };
  },
  Linked: ({ url, src }, { model }) =>
    model.watching?.url === url
      ? { model: { watching: { ...model.watching, src } } }
      : {},
  LinkFailed: ({ url }, { model }) =>
    model.watching?.url === url
      ? {
          model: {
            watching: {
              ...model.watching,
              src: '',
              retry: null,
              problem: 'Couldn’t open this lesson.',
            },
          },
        }
      : {},
  WatchMinimized: ({ minimized }, { model }) =>
    model.watching
      ? { model: { watching: { ...model.watching, minimized } } }
      : {},
  WatchClosed: () => ({ model: { watching: null } }),
  Watched: ({ id, lesson, done }, { props, model }) =>
    props.computer.reachable
      ? {
          model: model.watching
            ? { watching: { ...model.watching, retry: null, problem: '' } }
            : {},
          command: mark({
            url: model.watching?.url ?? '',
            computer: props.computer.id,
            id,
            lesson,
            done,
          }),
        }
      : {
          model: {
            pending: [
              ...model.pending.filter(
                (x) => x.done === null || x.id !== id || x.lesson !== lesson,
              ),
              { id, lesson, done, seconds: null },
            ],
          },
        },
  WatchFailed: ({ url, done }, { model }) =>
    model.watching?.url === url
      ? {
          model: {
            watching: {
              ...model.watching,
              retry: done,
              problem: 'Couldn’t save your progress.',
            },
          },
        }
      : { model: { problem: 'Couldn’t save your progress.' } },
  KeepRequested: ({ files, remove }, { props }) => ({
    model: { notice: '' },
    command: download({ files, remove, computer: props.computer.id }),
  }),
  FeedbackSent: ({ id, lesson, text }, { props }) => ({
    command: review({ computer: props.computer.id, id, lesson, text }),
  }),
  Retried: ({ id }, { props }) =>
    !props.computer.reachable
      ? {}
      : {
          model: { problem: '' },
          command: retry({ computer: props.computer.id, id }),
        },
  Failed: ({ computer }, { props }) =>
    computer !== props.computer.id
      ? {}
      : { model: { problem: 'Couldn’t retry this series.' } },
};
