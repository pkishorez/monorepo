import {
  type ModelChoice,
  Provider,
  sameModel,
} from '@kestack/connect-protocol/agent';
import type { KeptModel } from '../../store/contract/index.js';
import { Schema } from 'effect';

export const PROVIDERS = Provider.literals;

const isProvider = Schema.is(Provider);

const isChoice = Schema.is(
  Schema.Struct({
    provider: Provider,
    model: Schema.String,
    effort: Schema.optionalKey(
      Schema.Literals(['low', 'medium', 'high', 'xhigh', 'max']),
    ),
  }),
);

export const onOf = (kept: ReadonlyArray<string>) =>
  new Set(kept.filter(isProvider));

export const choicesOf = (
  kept: ReadonlyArray<KeptModel>,
  on: ReadonlySet<string>,
): ReadonlyArray<ModelChoice> =>
  kept
    .filter(isChoice)
    .filter((choice) => on.has(choice.provider))
    .map((choice) => ({ ...choice }) as ModelChoice);

export const offIn = (
  models: ReadonlyArray<ModelChoice>,
  on: ReadonlySet<string>,
) => models.filter((model) => !on.has(model.provider));

export const twiceIn = (models: ReadonlyArray<ModelChoice>) =>
  models.filter(
    (model, at) => models.findIndex((other) => sameModel(other, model)) !== at,
  );

export const keptOf = (
  models: ReadonlyArray<ModelChoice>,
): ReadonlyArray<KeptModel> => models.map((model) => ({ ...model }));
