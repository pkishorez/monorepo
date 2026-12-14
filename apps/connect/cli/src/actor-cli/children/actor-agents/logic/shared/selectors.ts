import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type ModelChoice,
  Provider,
  sameModel,
} from '@kestack/connect-plugin-contract/shared';
import type { AgentsShape } from './shape.js';

type Model = InstanceOf<typeof AgentsShape>['model'];

export const settingsOf = ({ on, models }: Pick<Model, 'on' | 'models'>) => ({
  on,
  models,
});

export const offOf = (on: ReadonlyArray<Provider>) =>
  Provider.literals.filter((provider) => !on.includes(provider));

const sameOn = (a: ReadonlyArray<Provider>, b: ReadonlyArray<Provider>) =>
  a.length === b.length && a.every((provider) => b.includes(provider));

export const sameModels = (
  a: ReadonlyArray<ModelChoice>,
  b: ReadonlyArray<ModelChoice>,
) =>
  a.length === b.length &&
  a.every(
    (model, at) => sameModel(model, b[at]!) && model.effort === b[at]!.effort,
  );

export const isKept = (model: Model) =>
  sameOn(model.on, model.stored.on) &&
  sameModels(model.models, model.stored.models);

export const offIn = (
  models: ReadonlyArray<ModelChoice>,
  on: ReadonlyArray<Provider>,
) => models.filter((model) => !on.includes(model.provider));

export const twiceIn = (models: ReadonlyArray<ModelChoice>) =>
  models.filter(
    (model, at) => models.findIndex((other) => sameModel(other, model)) !== at,
  );
