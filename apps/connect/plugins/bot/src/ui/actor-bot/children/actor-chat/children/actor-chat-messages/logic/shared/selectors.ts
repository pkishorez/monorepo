import type { ChatMessagesData } from './shape.ts';

export const messagesOf = ({ model }: ChatMessagesData) =>
  model.rows
    .map(({ row }) => row)
    .toSorted((a, b) => a.createdAt - b.createdAt);

export const messagesLoading = ({ model }: ChatMessagesData) =>
  model.status === 'loading' ||
  (model.rows.length === 0 && model.neverSynced.length > 0);

export const messagesProblem = ({ model }: ChatMessagesData) =>
  model.status === 'failed' ? model.problem : null;
