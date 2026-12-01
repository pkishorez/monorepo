import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { sessionRouteOf } from '../../../logic/shared/index.ts';
import { name, remember } from './commands.ts';
import {
  chosenIdOf,
  confirmOf,
  gitOf,
  isSending,
  type ProjectShape,
  reasonOf,
  type StepLine,
  startOf,
} from './shared/index.ts';

export const init: InitOf<typeof ProjectShape> = ({ key, project }) => ({
  model: {
    key,
    project,
    cards: null,
    unlisted: null,
    branches: null,
    reading: true,
    unread: null,
    where: {
      kind: 'here',
      branch: null,
      switching: false,
      name: '',
      base: null,
      worktree: true,
    },
    whereOpen: false,
    skills: {},
    attachments: [],
    refused: [],
    sending: null,
    problem: null,
  },
});

const withLine = (lines: ReadonlyArray<StepLine>, line: StepLine) => [
  ...lines.filter(({ step }) => step !== line.step),
  line,
];

type Updates = UpdatesOf<typeof ProjectShape>;

const sendUpdates: Pick<
  Updates,
  | 'SendAsked'
  | 'Named'
  | 'SwitchConfirmed'
  | 'SwitchCancelled'
  | 'StepReported'
  | 'Started'
  | 'StartRefused'
  | 'StartFailed'
> = {
  SendAsked: ({ text }, data) => {
    if (isSending(data) || reasonOf(data) !== null) return {};
    const start = startOf(data, text);
    if (start === null) return {};
    return {
      model: { sending: { _tag: 'Naming' }, problem: null, refused: [] },
      command: name(start),
    };
  },
  Named: ({ start }, data) => {
    if (data.model.sending?._tag !== 'Naming') return {};
    const confirm = confirmOf(data.model.where, gitOf(data));
    return {
      model: {
        sending:
          confirm === null
            ? { _tag: 'Starting', start, steps: [] }
            : { _tag: 'Confirming', start, ...confirm },
      },
    };
  },
  SwitchConfirmed: (_, { model }) =>
    model.sending?._tag === 'Confirming'
      ? {
          model: {
            sending: {
              _tag: 'Starting',
              start: { ...model.sending.start, confirmed: true },
              steps: [],
            },
          },
        }
      : {},
  SwitchCancelled: (_, { model }) =>
    model.sending?._tag === 'Confirming' ? { model: { sending: null } } : {},
  StepReported: ({ id, line }, { model }) =>
    model.sending?._tag === 'Starting' && model.sending.start.id === id
      ? {
          model: {
            sending: {
              ...model.sending,
              steps: withLine(model.sending.steps, line),
            },
          },
        }
      : {},
  Started: ({ id, prompt }, { model }) =>
    model.sending?._tag === 'Starting' && model.sending.start.id === id
      ? {
          model: { sending: null, attachments: [] },
          command: Router.push(
            sessionRouteOf({ key: model.key, session: id, sent: prompt }),
          ),
        }
      : {},
  StartRefused: ({ id, branch, sessions }, { model }) =>
    model.sending?._tag === 'Starting' && model.sending.start.id === id
      ? {
          model: {
            sending: {
              _tag: 'Confirming',
              start: model.sending.start,
              branch,
              sessions,
            },
            reading: true,
          },
        }
      : {},
  StartFailed: ({ id, why }, { model }) =>
    model.sending?._tag === 'Starting' && model.sending.start.id === id
      ? { model: { sending: null, problem: why, reading: true } }
      : {},
};

const whereUpdates: Pick<
  Updates,
  | 'WhereOpened'
  | 'WhereClosed'
  | 'WhereKindPicked'
  | 'BranchPicked'
  | 'SwitchPicked'
  | 'NameTyped'
  | 'BasePicked'
  | 'WorktreePicked'
> = {
  WhereOpened: (_, { model }) =>
    model.branches?._tag === 'NotGit'
      ? {}
      : { model: { whereOpen: true, reading: true, unread: null } },
  WhereClosed: () => ({ model: { whereOpen: false } }),
  WhereKindPicked: ({ kind }, { model }) => ({
    model: { where: { ...model.where, kind } },
  }),
  BranchPicked: ({ branch }, { model }) => ({
    model: { where: { ...model.where, kind: 'branch', branch } },
  }),
  SwitchPicked: ({ switching }, { model }) => ({
    model: { where: { ...model.where, switching } },
  }),
  NameTyped: ({ name: typed }, { model }) => ({
    model: { where: { ...model.where, name: typed } },
  }),
  BasePicked: ({ base }, { model }) => ({
    model: { where: { ...model.where, base } },
  }),
  WorktreePicked: ({ worktree }, { model }) => ({
    model: { where: { ...model.where, worktree } },
  }),
};

export const updates: Updates = {
  ...whereUpdates,
  ...sendUpdates,
  ChoicePicked: ({ choice }, data) => ({
    command: remember({ id: chosenIdOf(data), choice }),
  }),
  FilesAttached: ({ attachments, refused }, { model }) =>
    model.sending !== null
      ? {}
      : {
          model: {
            attachments: [...model.attachments, ...attachments],
            refused,
          },
        },
  AttachmentRemoved: ({ index }, { model }) =>
    model.sending !== null
      ? {}
      : {
          model: {
            attachments: model.attachments.filter((_, at) => at !== index),
            refused: [],
          },
        },
  ProblemDismissed: () => ({ model: { problem: null } }),
  RetryAsked: () => ({
    model: { unlisted: null, reading: true, unread: null },
  }),
  CardsListed: ({ cards }) => ({ model: { cards, unlisted: null } }),
  CardsUnlisted: ({ why }) => ({ model: { unlisted: why } }),
  BranchesRead: ({ branches }) => ({
    model: { branches, reading: false, unread: null },
  }),
  BranchesUnread: ({ why }) => ({ model: { reading: false, unread: why } }),
  SkillsListed: ({ harness, skills }, { model }) => ({
    model: { skills: { ...model.skills, [harness]: skills } },
  }),
  ChoiceSaved: ({ failed }) =>
    failed === null ? {} : { model: { problem: failed } },
};
