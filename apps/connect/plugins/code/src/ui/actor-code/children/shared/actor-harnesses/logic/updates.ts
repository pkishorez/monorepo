import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { check, disable, enable, test } from './commands.ts';
import type { Doing, HarnessesShape } from './shared/index.ts';

export const init: InitOf<typeof HarnessesShape> = ({ key }) => ({
  model: {
    key,
    cards: null,
    unlisted: null,
    doing: {},
    tests: {},
    problems: {},
    checking: false,
  },
});

const without = <V>(record: Readonly<Record<string, V>>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([each]) => each !== key));

const start = (
  model: { readonly doing: Readonly<Record<string, Doing>> },
  harness: string,
  doing: Doing,
) => ({ ...model.doing, [harness]: doing });

export const updates: UpdatesOf<typeof HarnessesShape> = {
  EnableAsked: ({ harness }, { model, props }) =>
    !props.writable || model.doing[harness] !== undefined
      ? {}
      : {
          model: {
            doing: start(model, harness, 'enabling'),
            problems: without(model.problems, harness),
          },
          command: enable({ key: model.key, harness }),
        },
  DisableAsked: ({ harness }, { model, props }) =>
    !props.writable || model.doing[harness] !== undefined
      ? {}
      : {
          model: {
            doing: start(model, harness, 'disabling'),
            problems: without(model.problems, harness),
            tests: without(model.tests, harness),
          },
          command: disable({ key: model.key, harness }),
        },
  TestAsked: ({ harness }, { model, props }) =>
    !props.writable || model.doing[harness] !== undefined
      ? {}
      : {
          model: {
            doing: start(model, harness, 'testing'),
            tests: without(model.tests, harness),
          },
          command: test({ key: model.key, harness }),
        },
  CheckAsked: (_, { model, props }) =>
    !props.writable || model.checking
      ? {}
      : { model: { checking: true }, command: check({ key: model.key }) },
  RetryAsked: () => ({ model: { unlisted: null } }),
  CardsListed: ({ cards }) => ({ model: { cards, unlisted: null } }),
  CardsUnlisted: ({ why }) => ({ model: { unlisted: why } }),
  Enabled: ({ args, failed }, { model }) => ({
    model: {
      doing: without(model.doing, args.harness),
      problems:
        failed === null
          ? model.problems
          : { ...model.problems, [args.harness]: failed },
    },
  }),
  Disabled: ({ args, failed }, { model }) => ({
    model: {
      doing: without(model.doing, args.harness),
      problems:
        failed === null
          ? model.problems
          : { ...model.problems, [args.harness]: failed },
    },
  }),
  Tested: ({ args, test: result }, { model }) => ({
    model: {
      doing: without(model.doing, args.harness),
      tests: { ...model.tests, [args.harness]: result },
    },
  }),
  Checked: ({ failed }) => ({
    model: { checking: false, unlisted: failed },
  }),
};
