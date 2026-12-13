import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { submit, link, configure, mark, download, review } from './commands.ts';
import { lessonUrlOf, type ExplainerShape } from './shared/index.ts';

export const init: InitOf<typeof ExplainerShape> = () => ({
  model: {
    kept: [],
    pending: [],
    notice: '',
    problem: '',
    unsaved: [],
    draft: null,
    folder: null,
    history: false,
    settings: false,
    keyState: null,
    checking: false,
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
  SettingsOpened: (_, { props }) => ({
    model: { settings: true, checking: true, keyState: null },
    command: configure({
      computer: props.computer.id,
      operation: 'read',
      token: null,
    }),
  }),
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
  KeySubmitted: ({ token }, { props }) => ({
    model: { checking: true },
    command: configure({
      computer: props.computer.id,
      operation: 'save',
      token,
    }),
  }),
  KeyRemoved: (_, { props }) => ({
    model: { checking: true },
    command: configure({
      computer: props.computer.id,
      operation: 'remove',
      token: null,
    }),
  }),
  Configured: ({ state, computer }, { props }) =>
    computer === props.computer.id
      ? { model: { checking: false, keyState: state } }
      : {},
  Opened: () => ({
    model: {
      draft: { topic: '', agent: 'codex', model: '', voice: 'kokoro' },
      problem: '',
    },
  }),
  Closed: () => ({ model: { draft: null, problem: '' } }),
  Edited: ({ topic, agent, model, voice, direction }) => ({
    model: {
      draft: {
        topic,
        agent,
        model,
        voice,
        ...(direction ? { direction } : {}),
      },
    },
  }),
  Submitted: (_, { props, model }) =>
    !props.computer.reachable || !model.draft?.topic.trim()
      ? {}
      : {
          model: { draft: null, problem: '' },
          command: submit({
            computer: props.computer.id,
            original: null,
            request: model.draft,
          }),
        },
  Retried: ({ id }, { props }) =>
    !props.computer.reachable
      ? {}
      : {
          model: { problem: '' },
          command: submit({
            computer: props.computer.id,
            original: null,
            request: id,
          }),
        },
  Failed: ({ id, request, computer }, { model, props }) => {
    if (computer !== props.computer.id) return {};
    if (typeof request === 'string')
      return { model: { problem: 'Couldn’t retry this series.' } };
    return { model: { unsaved: [...model.unsaved, { id, request }] } };
  },
  Resent: ({ id }, { props, model }) => {
    const item = model.unsaved.find((row) => row.id === id);
    if (!item || !props.computer.reachable) return {};
    return {
      model: { unsaved: model.unsaved.filter((row) => row.id !== id) },
      command: submit({
        computer: props.computer.id,
        original: id,
        request: item.request,
      }),
    };
  },
  Dismissed: ({ id }, { model }) => ({
    model: { unsaved: model.unsaved.filter((row) => row.id !== id) },
  }),
};
