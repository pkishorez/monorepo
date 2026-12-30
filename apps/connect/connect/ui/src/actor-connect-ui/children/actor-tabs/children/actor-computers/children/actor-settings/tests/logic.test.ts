import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Settings } from '../index.ts';

const ada = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};

it('leads back to the Computers when the account changes, so the next one opens on its own', () => {
  const s = Story.start(Settings, {
    props: {
      account: ada,
      accounts: [ada],
      switchingTo: null,
      accountProblem: null,
      release: {
        update: null,
        releasedAt: '2026-01-05T12:00:00.000Z',
        check: { isChecking: false, problem: null },
      },
      isOpen: true,
    },
  });
  s.send({ _tag: 'AccountAsked', ask: { _tag: 'SwitchTo', id: 'grace' } });
  s.emitted({ _tag: 'Went', to: { _tag: 'Computers' } });
  expect(s.running.map(({ name }) => name)).toEqual(['changeAccounts']);
});
