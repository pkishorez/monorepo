import type { Plugin } from '@oxlint/plugins';
import { contractValues } from './contract-values.ts';
import { noCommentText } from './no-comment-text.ts';
import { noComments } from './no-comments.ts';
import { noStar } from './no-star.ts';
import { valuesBeforeTypes } from './values-before-types.ts';

const plugin: Plugin = {
  meta: { name: 'monoverse' },
  rules: {
    'contract-values': contractValues,
    'no-comments': noComments,
    'no-comment-text': noCommentText,
    'no-star': noStar,
    'values-before-types': valuesBeforeTypes,
  },
};

export default plugin;

export const plugins = ['unicorn', 'typescript', 'oxc', 'import'] as const;

export const rules = {
  'monoverse/no-comments': 'error',
  'monoverse/no-comment-text': 'error',
  'monoverse/no-star': 'error',
  'monoverse/values-before-types': 'error',
  'typescript/ban-ts-comment': 'error',
  'typescript/consistent-type-imports': 'error',
  'unicorn/no-abusive-eslint-disable': 'error',
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'import/no-cycle': 'error',
  'import/default': 'off',
  'import/namespace': 'off',
} as const;
