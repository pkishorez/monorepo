import type { ChatSessionData } from './shape.ts';

export const sessionOf = ({ model }: ChatSessionData) =>
  model.rows[0]?.row ?? null;

export const sessionLoading = (data: ChatSessionData) =>
  sessionOf(data) === null &&
  (data.model.status === 'loading' || data.model.neverSynced.length > 0);

export const sessionProblem = ({ model }: ChatSessionData) =>
  model.status === 'failed' ? model.problem : null;
