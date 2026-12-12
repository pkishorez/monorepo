import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';
import plugin from '../oxlint/index.ts';

RuleTester.describe = describe;
RuleTester.it = it;

const filename = 'file.tsx';
const errors = [{ messageId: 'commentText' }];

new RuleTester().run('no-comment-text', plugin.rules['no-comment-text']!, {
  valid: [
    'export const A = () => <a>https://example.com // not at the start</a>;',
    "export const A = () => <a>{'// meant to be seen'}</a>;",
    'export const A = () => <a>{/* a comment */}</a>;',
  ].map((code) => ({ filename, code })),
  invalid: [
    'export const A = () => <a>// drawn</a>;',
    'export const A = () => <a>/* drawn */</a>;',
    'export const A = () => <a>\n  one\n  // drawn\n</a>;',
  ].map((code) => ({ filename, code, errors })),
});
