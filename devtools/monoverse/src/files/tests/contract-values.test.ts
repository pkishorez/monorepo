import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';
import plugin from '../oxlint/index.ts';

RuleTester.describe = describe;
RuleTester.it = it;

const rule = plugin.rules['contract-values']!;
const inContract = { filename: '/r/src/services/store/contract/index.ts' };

new RuleTester().run('contract-values', rule, {
  valid: [
    {
      ...inContract,
      code: [
        "import { Context, Data } from 'effect';",
        "export class Store extends Context.Service<Store, {}>()('Store') {}",
        "export class Gone extends Data.TaggedError('Gone')<{}> {}",
        'export class Broke extends Error {}',
        "export const NAME = 'Store';",
        'export interface Shape { readonly a: string }',
        'export type Id = string;',
        "export type { Other } from '../../other/index.ts';",
        "export { Part } from './part.ts';",
      ].join('\n'),
    },
    {
      filename: '/r/src/services/store/real/index.ts',
      code: 'export const make = () => 1;',
    },
  ],
  invalid: [
    {
      ...inContract,
      code: 'export const make = () => 1;',
      errors: [{ messageId: 'value' }],
    },
    {
      ...inContract,
      code: 'export function make() {}\nexport default 1;',
      errors: [{ messageId: 'value' }, { messageId: 'value' }],
    },
    {
      ...inContract,
      code: "export { make } from '../real/index.ts';\nexport * from 'effect';",
      errors: [{ messageId: 'reexport' }, { messageId: 'reexport' }],
    },
  ],
});
