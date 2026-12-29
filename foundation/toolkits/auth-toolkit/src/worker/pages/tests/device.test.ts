import { Effect } from 'effect';
import type { Runtime } from '@kestack/kabuki';
import { describe, expect, it } from 'vitest';
import { routes } from '../routes.ts';
import {
  find,
  harness,
  run,
  back,
  push,
  routeShown,
  sendTo,
  loaded,
  shownData,
  until,
  twoAccounts,
} from './harness.ts';

const state = (app: Runtime) => find(app, 'Device')!.state;

const asked = (app: Runtime, userCode: string) =>
  until(() =>
    expect(shownData(app, 'Device')?.lookup).toMatchObject({ userCode }),
  );

const asking = (app: Runtime) =>
  until(() => expect(state(app)).toEqual({ _tag: 'Asking', failure: null }));

const withCodes = () => {
  const server = twoAccounts();
  server.devices = {
    AAAA1111: { userCode: 'AAAA1111', status: 'pending', app: 'acme-cli' },
    BBBB2222: { userCode: 'BBBB2222', status: 'pending', app: 'notes-cli' },
  };
  return server;
};

const approved = (app: Runtime) =>
  Effect.gen(function* () {
    sendTo(app, 'Device', { _tag: 'Approved', userId: 'ada', note: '' });
    yield* until(() =>
      expect(state(app)).toEqual({
        _tag: 'Done',
        code: 'AAAA1111',
        app: 'acme-cli',
        approved: true,
      }),
    );
  });

describe('the Device Screen after an answer', () => {
  it('Back to it with no code: the code to enter, not the old success', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(withCodes());
        const app = yield* tab.open('/device');
        yield* loaded(app, 'Device');
        push(app, routes.Device({ code: 'AAAA1111' }));
        yield* asked(app, 'AAAA1111');
        yield* approved(app);
        back(app);
        yield* asking(app);
      }),
    ));

  it('a move to another code asks about that one', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(withCodes());
        const app = yield* tab.open('/device?code=AAAA1111');
        yield* asked(app, 'AAAA1111');
        yield* approved(app);
        push(app, routes.Device({ code: 'BBBB2222' }));
        yield* asked(app, 'BBBB2222');
        yield* asking(app);
        sendTo(app, 'Device', { _tag: 'Approved', userId: 'ada', note: '' });
        yield* until(() =>
          expect(state(app)).toEqual({
            _tag: 'Done',
            code: 'BBBB2222',
            app: 'notes-cli',
            approved: true,
          }),
        );
      }),
    ));

  it('an ended code’s failure stays with it', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(withCodes());
        const app = yield* tab.open('/device?code=AAAA1111');
        yield* asked(app, 'AAAA1111');
        tab.server.devices = {};
        sendTo(app, 'Device', { _tag: 'Approved', userId: 'ada', note: '' });
        yield* until(() => expect(state(app)).toMatchObject({ _tag: 'Ended' }));
        push(app, routes.Device());
        yield* asking(app);
      }),
    ));
});

describe('a code typed by hand', () => {
  const typed = (path: string, route: ReturnType<typeof routes.Device>) =>
    run(
      Effect.gen(function* () {
        const tab = harness(withCodes());
        const app = yield* tab.open(path);
        yield* loaded(app, 'Device');
        sendTo(app, 'Device', { _tag: 'CodeEntered', code: ' AAAA1111 ' });
        yield* until(() => expect(routeShown(app), path).toEqual(route));
      }),
    );

  it('goes where routes.Device goes, keeping the hinted Account', async () => {
    await typed('/device', routes.Device({ code: 'AAAA1111' }));
    await typed(
      '/device?account=ada%40acme.dev',
      routes.Device({ code: 'AAAA1111', account: 'ada@acme.dev' }),
    );
  });
});
