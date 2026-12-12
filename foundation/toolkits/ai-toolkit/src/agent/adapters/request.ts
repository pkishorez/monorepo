import type { Request } from '../contract/index.ts';
import type { Question } from '../../projection/index.ts';

export const requestOf = (
  question: Question | undefined,
  id: string,
  native: unknown,
): Request => ({
  id,
  kind: question?.kind ?? 'approval',
  title: question?.title ?? 'The agent asks',
  ...(question?.detail === undefined ? {} : { detail: question.detail }),
  ...(question?.call === undefined ? {} : { call: question.call }),
  items: question?.items ?? [],
  native,
});
