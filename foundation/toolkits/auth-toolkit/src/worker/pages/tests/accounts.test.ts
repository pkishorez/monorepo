import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { routes } from '../routes.ts';
import {
  find,
  harness,
  run,
  back,
  push,
  settle,
  drawnData,
  twoAccounts,
  wait,
} from './harness.ts';

const drawn = (app: Parameters<typeof drawnData>[0], name: string) =>
  drawnData(app, name, true);

const activeShown = (app: Parameters<typeof drawnData>[0], name: string) =>
  drawnData(app, name)?.accounts.active;

describe('an Account Switch in another tab', () => {
  it('while the page is still loading: checked once its data arrives, and loaded anew', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const open = tab.hold('Home');
        const app = yield* tab.open('/');
        yield* wait(200);
        expect(find(app, 'Home')).toBeDefined();
        expect(drawnData(app, 'Home')).toBeUndefined();
        tab.server.active = 'grace';
        tab.shown();
        yield* wait(10);
        open();
        yield* settle;
        expect(activeShown(app, 'Home')).toBe('grace');
        expect(drawnData(app, 'Home')?.signIns[0]?.id).toBe('grace-here');
      }),
    ));

  it('during a load, then Back: the page before is not shown from its copy for the Account before', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* settle;
        expect(activeShown(app, 'Home')).toBe('ada');
        const open = tab.hold('Device');
        push(app, routes.Device());
        yield* wait(200);
        tab.server.active = 'grace';
        tab.shown();
        yield* wait(10);
        open();
        yield* settle;
        expect(activeShown(app, 'Device')).toBe('grace');
        tab.hold('Home');
        back(app);
        yield* wait(10);
        expect(activeShown(app, 'Home')).not.toBe('ada');
      }),
    ));

  it('with this tab in view: the page before shows its copy only while it is checked again', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* settle;
        push(app, routes.Device());
        yield* settle;
        tab.server.active = 'grace';
        const open = tab.hold('Home');
        back(app);
        yield* wait(10);
        expect(drawn(app, 'Home')).toMatchObject({
          _tag: 'Success',
          refreshing: true,
        });
        yield* wait(200);
        expect(drawn(app, 'Home')).toMatchObject({
          _tag: 'Success',
          refreshing: true,
        });
        open();
        yield* settle;
        expect(activeShown(app, 'Home')).toBe('grace');
      }),
    ));
});
