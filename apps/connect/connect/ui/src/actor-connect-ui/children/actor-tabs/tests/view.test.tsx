import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Tabs } from '../index.ts';
import { Body } from '../view/index.ts';

const ada = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};

const props = {
  account: ada,
  accounts: [ada],
  switchingTo: null,
  accountProblem: null,
  connections: { connectServer: 'connect-1', computers: {} },
  downloads: [],
  hasMicrophone: true,
};

const answered = <A,>(value: A) => ({
  value: {
    _tag: 'Success' as const,
    value,
    fetching: false,
    stale: false,
    paused: false,
    hasOlder: false,
    loadingOlder: false,
    at: 0,
  },
});

const unanswered = {
  value: {
    _tag: 'Failure' as const,
    error: { message: 'Cloud can’t be reached' },
    value: null,
    fetching: false,
    paused: false,
  },
};

const assistantWhen = (computers: object) => {
  const { model, state } = Story.start(Tabs, {
    input: { address: '/' },
    props,
  }).send({
    _tag: 'Went',
    to: {
      _tag: 'Assistant',
      computerId: null,
      chatId: null,
      drawer: null,
    },
  });
  const data = {
    computers,
    apps: answered({ now: [], afterUpdate: [] }),
    news: answered({ cloudUi: null }),
    changes: { value: [] },
  };
  const self = { root: {}, props, model, state, data, send: () => undefined };
  return renderToStaticMarkup(
    <Body
      {...(self as never as Parameters<typeof Body>[0])}
      fullScreen={[]}
      hasQuestion={false}
      hasSignInWaiting={false}
      computers={null}
      assistant={[]}
      composers={[]}
      openApps={[]}
    />,
  );
};

const CONNECT_ONE = 'It works on your own Computer';

describe('The Assistant before any Computer is known', () => {
  it('asks to connect one when there is none', () => {
    expect(assistantWhen(answered({ computers: [] }))).toContain(CONNECT_ONE);
  });

  it('says Cloud can’t be reached, and never that there is none', () => {
    const shown = assistantWhen(unanswered);
    expect(shown).toContain('Cloud can’t be reached.');
    expect(shown).toContain('Try again');
    expect(shown).not.toContain(CONNECT_ONE);
  });
});
