import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Locator, Scene, Step } from '../../index.ts';
import type { Opening, Report, Scene as SceneType } from '../../types.ts';
import { accounts } from '../app.ts';
import {
  MacLive,
  ONLINE,
  OfficeLive,
  Paper,
  desk,
  deskScenes,
  mac,
  office,
  officeScenes,
  officeWorld,
  printer,
  tray,
} from './app.ts';

type SceneOfMac = SceneType<typeof MacLive>;

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const play = (id: string, world = officeWorld(), timeout = 200) =>
  run(
    Effect.gen(function* () {
      const stage = yield* Scene.headless(OfficeLive, world);
      return yield* Scene.play(stage, id, { timeout });
    }),
  );

const atMac = (scenes: ReadonlyArray<SceneOfMac>) =>
  opens([
    office.child('desk', [
      desk('has a Mac', { next: [desk.child('macs', 'mac', scenes)] }),
    ]),
  ]);

const opens = (next: Opening['next']) => [
  office.opens('opens', {
    steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
    next,
  }),
];

describe('The world', () => {
  it('lists the app’s Scenes, then each isolated one reached through scene.child, at any depth', () => {
    expect(
      Scene.list(officeWorld()).map(({ id, kind, depth, parent, actor }) => ({
        id,
        kind,
        depth,
        parent,
        actor,
      })),
    ).toEqual([
      {
        id: 'the-office-opens',
        kind: 'app',
        depth: 0,
        parent: null,
        actor: 'Office',
      },
      {
        id: 'the-office-opens/desk/loses-its-mac',
        kind: 'app',
        depth: 1,
        parent: 'the-office-opens',
        actor: 'Desk',
      },
      {
        id: 'Desk:with-one-mac',
        kind: 'isolated',
        depth: 0,
        parent: null,
        actor: 'Desk',
      },
      {
        id: 'Desk:with-one-mac/macs:mac/is-renamed',
        kind: 'isolated',
        depth: 1,
        parent: 'Desk:with-one-mac',
        actor: 'Mac',
      },
      {
        id: ONLINE,
        kind: 'isolated',
        depth: 0,
        parent: null,
        actor: 'Mac',
      },
      {
        id: `${ONLINE}/is-removed`,
        kind: 'isolated',
        depth: 1,
        parent: ONLINE,
        actor: 'Mac',
      },
      {
        id: `${ONLINE}/goes-offline`,
        kind: 'isolated',
        depth: 1,
        parent: ONLINE,
        actor: 'Mac',
      },
    ]);
  });

  it('lists an isolated Scene once, wherever it is placed', () => {
    const listed = Scene.list({
      scenes: [
        ...officeScenes,
        office.opens('opens again', {
          next: [office.child('desk', deskScenes)],
        }),
      ],
    });
    expect(listed.filter(({ kind }) => kind === 'isolated')).toHaveLength(5);
    expect(() =>
      Scene.list({
        scenes: [
          ...officeScenes,
          office.opens('opens again', {
            next: [
              office.child('desk', [
                desk.isolated('With one Mac', { about: 'another' }),
              ]),
            ],
          }),
        ],
      }),
    ).toThrow('two Scenes are isolated with the id Desk:with-one-mac');
  });

  it('refuses an isolated Scene at the top, or below the top of a Child’s list', () => {
    expect(() =>
      FakeWorld.make([accounts], {
        scenes: [office.isolated('alone', {}) as never],
      }),
    ).toThrow(
      'Scene: "alone" is written with scene.isolated, but the root mounted alone is the app: write it with scene.opens',
    );
    expect(() =>
      FakeWorld.make([accounts], {
        scenes: opens([
          office.child('desk', [
            desk('loses its Mac', {
              next: [desk.isolated('With one Mac', {})],
            }),
          ]),
        ]),
      }),
    ).toThrow(
      `Scene: "With one Mac" is written with scene.isolated, so it goes at the top of a Child's list placed with scene.child, not under opens/desk/loses-its-mac`,
    );
    expect(() =>
      FakeWorld.make([accounts], {
        scenes: opens([
          office.child('desk', [
            desk.isolated('With one Mac', {
              next: [desk.child('macs', 'mac', [mac.opens('opens') as never])],
            }),
          ]),
        ]),
      }),
    ).toThrow('Scene: "opens" is written with scene.opens');
  });
});

describe('An isolated Scene', () => {
  it('mounts its Actor alone, with its Input and Props, its controls run first', async () => {
    const report = await play(ONLINE);
    expect(report).toEqual({
      id: ONLINE,
      kind: 'isolated',
      ok: true,
      failure: null,
      scenes: [
        {
          id: ONLINE,
          name: 'Online, as Ada',
          kind: 'isolated',
          steps: [{ label: 'accounts: SignInAs', ok: true }],
          expect: 'held',
        },
      ],
    });
  });

  it('opens the Actor alone, the root of its own Runtime', () =>
    run(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(OfficeLive, officeWorld());
        const heard: Array<unknown> = [];
        const runtime = yield* stage
          .open(Effect.void, {
            actor: MacLive,
            input: { name: 'pc' },
            props: { online: false },
            emitted: (emit) => void heard.push(emit),
          })
          .pipe(Effect.orDie);
        expect(runtime.snapshot.root).toMatchObject({
          path: 'Mac',
          props: { online: false },
          model: { name: 'pc' },
        });
        yield* Effect.promise(() => runtime.start());
        runtime.root.send({ _tag: 'RemoveAsked' } as never);
        expect(heard).toEqual([{ _tag: 'Removed', name: 'pc' }]);
      }),
    ));

  it('plays its Children’s Scenes under it, and an app Scene’s steps on the app', async () => {
    expect((await play('Desk:with-one-mac/macs:mac/is-renamed')).ok).toBe(true);
    const app = await play('the-office-opens/desk/loses-its-mac');
    expect(app.ok).toBe(true);
    expect(app.kind).toBe('app');
  });

  it('hands its Actor new Props with scene.props', async () => {
    const report = await play(`${ONLINE}/goes-offline`);
    expect(report.ok).toBe(true);
    expect(report.scenes[1]).toEqual({
      id: `${ONLINE}/goes-offline`,
      name: 'goes offline',
      kind: 'isolated',
      steps: [{ label: 'props of Mac', ok: true }],
      expect: 'held',
    });
  });

  it('fails at Props their Schema refuses, or anywhere but an isolated Scene of its Actor', async () => {
    const world = officeWorld(
      opens([
        office.child('desk', [
          desk.isolated('With one Mac', {
            next: [
              desk.child('macs', 'mac', [
                mac('goes offline', {
                  steps: [mac.props({ online: false })],
                }),
              ]),
            ],
          }),
          desk('has a Mac', {
            next: [
              desk.child('macs', 'mac', [
                mac('goes offline', { steps: [mac.props({ online: false })] }),
                mac.isolated('Online', {
                  input: { name: 'mac' },
                  props: { online: true },
                  next: [
                    mac('goes odd', {
                      steps: [mac.props({ online: 'no' as never })],
                    }),
                  ],
                }),
              ]),
            ],
          }),
        ]),
      ]),
    );
    const reasonOf = async (id: string) =>
      (await play(id, world)).failure?.reason;
    expect(await reasonOf('opens/desk/has-a-mac/macs:mac/goes-offline')).toBe(
      'scene.props hands new Props to the Actor mounted alone, so it plays in an isolated Scene',
    );
    expect(await reasonOf('Desk:with-one-mac/macs:mac/goes-offline')).toBe(
      'scene.props hands new Props to the Actor mounted alone, so it goes in a Scene of Desk, not of Mac',
    );
    const odd = await play('Mac:online/goes-odd', world);
    expect(odd.failure).toMatchObject({
      scene: 'Mac:online/goes-odd',
      step: 0,
      address: 'Mac',
    });
    expect(odd.failure?.reason).toMatch(/^Mac refused its Props: /);
  });

  it('records what its Actor Emits, and checks emitted among them, in order', async () => {
    expect((await play(`${ONLINE}/is-removed`)).ok).toBe(true);
    const world = officeWorld(
      atMac([
        mac.isolated('Online', {
          input: { name: 'mac' },
          props: { online: true },
          next: [
            mac('is renamed, then removed', {
              steps: [
                mac.send({ _tag: 'Renamed', name: 'pc' }),
                mac.send({ _tag: 'RemoveAsked' }),
              ],
              emitted: [{ _tag: 'Removed', name: 'pc' }],
            }),
            mac('is removed, then renamed', {
              steps: [
                mac.send({ _tag: 'RemoveAsked' }),
                mac.send({ _tag: 'Renamed', name: 'pc' }),
              ],
              emitted: [
                { _tag: 'Renamed', name: 'pc' },
                { _tag: 'Removed', name: 'mac' },
              ],
            }),
          ],
        }),
      ]),
    );
    expect((await play('Mac:online/is-renamed-then-removed', world)).ok).toBe(
      true,
    );
    const late = await play('Mac:online/is-removed-then-renamed', world, 50);
    expect(late.failure).toEqual({
      scene: 'Mac:online/is-removed-then-renamed',
      step: null,
      reason:
        'emitted did not hold within 50ms: Mac Emitted [{"_tag":"Removed","name":"mac"},{"_tag":"Renamed","name":"pc"}]',
      address: 'Mac',
    });
    expect(late.scenes[1]?.expect).toBe('failed');
  });

  it('fails at emitted in the app, where Emits go to the parent', async () => {
    const world = officeWorld(
      atMac([
        mac('is removed', {
          steps: [mac.send({ _tag: 'RemoveAsked' })],
          emitted: [{ _tag: 'Removed', name: 'mac' }],
        }),
      ]),
    );
    const id = 'opens/desk/has-a-mac/macs:mac/is-removed';
    const report = await play(id, world);
    expect(report.failure).toEqual({
      scene: id,
      step: null,
      reason:
        "emitted checks what the Actor mounted alone Emits, so it goes in an isolated Scene's path, in a Scene of that Actor, not of Mac",
      address: null,
    });
  });

  it('fails, naming it, when a Child needs a Capability in one State and its other State Provides it', async () => {
    const report = await play(
      'Tray:stocked',
      officeWorld(atMac([tray.isolated('Stocked', {}) as never])),
    );
    expect(report.failure?.reason).toBe(
      'Tray could not be mounted alone: Tray needs test/Paper, which the Fake World does not give: in the app a parent Provides it, so here a Fake must',
    );
  });

  it('fails, naming it, when a Capability its tree needs is not in the world', async () => {
    const world = officeWorld(
      atMac([printer.isolated('With paper', {}) as never]),
    );
    const report = await play('Printer:with-paper', world);
    expect(report.failure).toEqual({
      scene: 'Printer:with-paper',
      step: null,
      reason:
        'Printer could not be mounted alone: Printer needs test/Paper, which the Fake World does not give: in the app a parent Provides it, so here a Fake must',
      address: null,
    });
    const given = await run(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(OfficeLive, world, {
          layer: Layer.succeed(Paper, { sheets: 3 }) as never,
        });
        return yield* Scene.play(stage, 'Printer:with-paper');
      }),
    );
    expect(given.ok).toBe(true);
  });

  it('in a browser, asks for the View it is drawn with', async () => {
    const world = officeWorld();
    const report = await Effect.runPromise(
      Scene.play(
        Scene.stage(
          {
            reopen: () => Promise.reject(new Error('not here')),
            draw: () => {},
          },
          world,
        ),
        ONLINE,
      ),
    );
    expect(report.failure?.reason).toBe(
      'Mac could not be mounted alone: give Scene.for(Mac, { view }) to draw it alone',
    );
  });
});

describe('View steps and see, with no screen', () => {
  it('fail, saying they need one', async () => {
    const world = officeWorld(
      opens([
        office('clicks', {
          steps: [Step.click(Locator.role('button', { name: 'Go' }))],
        }),
        office('sees', { see: [Locator.text('Hello')] }),
      ]),
    );
    const clicked = await play('opens/clicks', world);
    expect(clicked.failure).toEqual({
      scene: 'opens/clicks',
      step: 0,
      reason: 'needs a screen: play it in the browser',
      address: 'Office',
    });
    expect(clicked.scenes[1]?.steps).toEqual([
      {
        label: 'click button "Go"',
        ok: false,
        reason: 'needs a screen: play it in the browser',
      },
    ]);
    const seen: Report = await play('opens/sees', world);
    expect(seen.failure?.reason).toBe(
      'see needs a screen: play it in the browser',
    );
  });
});
