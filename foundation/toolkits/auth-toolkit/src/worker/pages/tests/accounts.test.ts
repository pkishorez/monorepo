import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { routes } from '../routes.ts';
import {
  find,
  harness,
  run,
  back,
  push,
  loaded,
  quiet,
  until,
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
        yield* until(() => expect(tab.calls['Home']).toBe(1));
        expect(find(app, 'Home')).toBeDefined();
        expect(drawnData(app, 'Home')).toBeUndefined();
        tab.server.active = 'grace';
        tab.shown();
        yield* wait(10);
        open();
        yield* until(() => {
          expect(activeShown(app, 'Home')).toBe('grace');
          expect(drawnData(app, 'Home')?.signIns[0]?.id).toBe('grace-here');
        });
      }),
    ));

  it('during a load, then Back: the page before is not shown from its copy for the Account before', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        expect(activeShown(app, 'Home')).toBe('ada');
        const open = tab.hold('Device');
        push(app, routes.Device());
        yield* until(() => expect(tab.calls['Device']).toBe(1));
        tab.server.active = 'grace';
        tab.shown();
        yield* wait(10);
        open();
        yield* until(() => expect(activeShown(app, 'Device')).toBe('grace'));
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
        yield* loaded(app, 'Home');
        push(app, routes.Device());
        yield* loaded(app, 'Device');
        tab.server.active = 'grace';
        const open = tab.hold('Home');
        back(app);
        yield* until(() =>
          expect(drawn(app, 'Home')).toMatchObject({
            _tag: 'Success',
            refreshing: true,
          }),
        );
        yield* quiet;
        expect(drawn(app, 'Home')).toMatchObject({
          _tag: 'Success',
          refreshing: true,
        });
        open();
        yield* until(() => expect(activeShown(app, 'Home')).toBe('grace'));
      }),
    ));
});
