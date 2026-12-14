import type { ModelChoice } from '@kestack/connect-plugin/server';
import type { Request } from '../../../../actions.ts';

export interface Chosen {
  readonly id?: string;
  readonly effort?: NonNullable<ModelChoice['effort']>;
}

export const chooseModel = (
  request: Pick<Request, 'agent' | 'model'>,
  models: ReadonlyArray<ModelChoice>,
): Chosen => {
  if (request.model) return { id: request.model };
  const first = models.find(({ provider }) => provider === request.agent);
  return first === undefined
    ? {}
    : {
        id: first.model,
        ...(first.effort === undefined ? {} : { effort: first.effort }),
      };
};
