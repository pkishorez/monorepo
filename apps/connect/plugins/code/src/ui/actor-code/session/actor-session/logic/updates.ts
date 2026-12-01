import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { sessionRouteOf } from '../../../logic/shared/index.ts';
import { answer, askAside, fork, send, stop } from './commands.ts';
import {
  arrived,
  choiceOf,
  paged,
  reasonOf,
  sessionOf,
  type SessionShape,
  windowOf,
} from './shared/index.ts';

export const init: InitOf<typeof SessionShape> = ({ key, session, sent }) => ({
  model: {
    key,
    session,
    window: null,
    unopened: null,
    paging: false,
    unpaged: null,
    pinned: sent,
    requests: [],
    whole: {},
    reading: [],
    cards: null,
    skills: null,
    choice: null,
    attachments: [],
    refused: [],
    sending: false,
    stopping: false,
    aside: 'closed',
    answering: null,
    forking: false,
    problem: null,
  },
});

type Updates = UpdatesOf<typeof SessionShape>;

const turnUpdates: Pick<
  Updates,
  | 'SendAsked'
  | 'Sent'
  | 'SendFailed'
  | 'StopAsked'
  | 'Stopped'
  | 'StopFailed'
  | 'ChoicePicked'
  | 'FilesAttached'
  | 'AttachmentRemoved'
> = {
  SendAsked: ({ text }, data) => {
    const { model } = data;
    if (model.sending || text.trim() === '' || reasonOf(data) !== null)
      return {};
    const picked =
      model.choice === null
        ? null
        : choiceOf(sessionOf(data), model.choice, model.cards);
    return {
      model: { sending: true, problem: null, refused: [] },
      command: send({
        key: model.key,
        session: model.session,
        text,
        attachments: model.attachments,
        settings:
          picked === null
            ? null
            : {
                model: picked.model,
                effort: picked.effort,
                permission: picked.permission,
              },
      }),
    };
  },
  Sent: ({ prompt }, { model }) => ({
    model: {
      sending: false,
      attachments: [],
      pinned: prompt ?? model.pinned,
    },
  }),
  SendFailed: ({ why }) => ({ model: { sending: false, problem: why } }),
  StopAsked: (_, { model }) =>
    model.stopping
      ? {}
      : {
          model: { stopping: true, problem: null },
          command: stop({ key: model.key, session: model.session }),
        },
  Stopped: () => ({ model: { stopping: false } }),
  StopFailed: ({ why }) => ({ model: { stopping: false, problem: why } }),
  ChoicePicked: ({ choice }) => ({ model: { choice } }),
  FilesAttached: ({ attachments, refused }, { model }) =>
    model.sending
      ? {}
      : {
          model: {
            attachments: [...model.attachments, ...attachments],
            refused,
          },
        },
  AttachmentRemoved: ({ index }, { model }) =>
    model.sending
      ? {}
      : {
          model: {
            attachments: model.attachments.filter((_, at) => at !== index),
            refused: [],
          },
        },
};

const transcriptUpdates: Pick<
  Updates,
  | 'Opened'
  | 'Unopened'
  | 'RetryAsked'
  | 'Arrived'
  | 'OlderAsked'
  | 'OlderLoaded'
  | 'OlderFailed'
  | 'WholeAsked'
  | 'WholeLoaded'
> = {
  Opened: ({ page }) => ({
    model: { window: windowOf(page), unopened: null },
  }),
  Unopened: ({ why }) => ({ model: { unopened: why } }),
  RetryAsked: () => ({ model: { unopened: null } }),
  Arrived: ({ messages, newest }, { model }) =>
    model.window === null
      ? {}
      : { model: { window: arrived(model.window, messages, newest) } },
  OlderAsked: (_, { model }) =>
    model.paging || model.window?.older == null
      ? {}
      : { model: { paging: true, unpaged: null } },
  OlderLoaded: ({ page }, { model }) =>
    model.window === null
      ? { model: { paging: false } }
      : { model: { window: paged(model.window, page), paging: false } },
  OlderFailed: ({ why }) => ({ model: { paging: false, unpaged: why } }),
  WholeAsked: ({ id }, { model }) =>
    model.whole[id] !== undefined || model.reading.includes(id)
      ? {}
      : { model: { reading: [...model.reading, id] } },
  WholeLoaded: ({ id, message }, { model }) => ({
    model: {
      reading: model.reading.filter((each) => each !== id),
      ...(message === null ? {} : { whole: { ...model.whole, [id]: message } }),
    },
  }),
};

const asideUpdates: Pick<
  Updates,
  | 'AsideOpened'
  | 'AsideClosed'
  | 'AsideAsked'
  | 'AsideAnswered'
  | 'AsideFailed'
  | 'ForkAsked'
  | 'Forked'
  | 'ForkFailed'
  | 'AnswerAsked'
  | 'Answered'
  | 'AnswerFailed'
> = {
  AsideOpened: (_, { model }) =>
    model.aside === 'closed' ? { model: { aside: 'open' } } : {},
  AsideClosed: (_, { model }) =>
    model.aside === 'open' ? { model: { aside: 'closed' } } : {},
  AsideAsked: ({ text }, { model }) =>
    model.aside !== 'open' || text.trim() === ''
      ? {}
      : {
          model: { aside: 'asking', problem: null },
          command: askAside({ key: model.key, session: model.session, text }),
        },
  AsideAnswered: () => ({ model: { aside: 'closed' } }),
  AsideFailed: ({ why }) => ({ model: { aside: 'closed', problem: why } }),
  ForkAsked: ({ at }, { model }) =>
    model.forking
      ? {}
      : {
          model: { forking: true, problem: null },
          command: fork({ key: model.key, session: model.session, at }),
        },
  Forked: ({ session }, { model }) => ({
    model: { forking: false },
    command: Router.push(sessionRouteOf({ key: model.key, session })),
  }),
  ForkFailed: ({ why }) => ({ model: { forking: false, problem: why } }),
  AnswerAsked: ({ request, reply }, { model }) =>
    model.answering !== null
      ? {}
      : {
          model: { answering: request, problem: null },
          command: answer({
            key: model.key,
            session: model.session,
            request,
            reply,
          }),
        },
  Answered: () => ({ model: { answering: null } }),
  AnswerFailed: ({ why }) => ({ model: { answering: null, problem: why } }),
};

export const updates: Updates = {
  ...turnUpdates,
  ...transcriptUpdates,
  ...asideUpdates,
  ProblemDismissed: () => ({ model: { problem: null, unpaged: null } }),
  Asked: ({ requests }) => ({ model: { requests } }),
  CardsListed: ({ cards }) => ({ model: { cards } }),
  SkillsListed: ({ skills }) => ({ model: { skills } }),
};
