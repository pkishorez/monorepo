# Testing

Every test of a Kabuki app fits one slot, chosen by the kind of code it
tests. Each slot has one tool and one file name, so there is no test to
place by taste. Why it is split this way is
[ADR 0063](adr/0063-a-story-tests-logic-and-a-scene-what-you-see.md) and
[ADR 0065](adr/0065-one-flow-to-test-and-to-watch.md).

| What is tested          | Tool                                 | File                                                  |
| ----------------------- | ------------------------------------ | ----------------------------------------------------- |
| An Actor's logic        | `Story`                              | `actor-*/tests/logic.test.ts`                         |
| What a person does      | `Flow`                               | `actor-*/flows/`, played by `src/tests/flows.test.ts` |
| A Service's Fake        | a contract test                      | `services/<name>/tests/contract.test.ts`              |
| A server's RPC handlers | a test over a real client and server | `rpc/<group>/tests/`, beside the group                |
| The whole real program  | a few end-to-end tests               | where the app keeps them                              |

- **An Actor's logic** is its `init` and its Updates: what each Message does
  to the State and Model, which Workers it then wants, which Commands it
  asks for, and what it Emits. A Story runs them pure, in Node: no Worker,
  Command, Fake or screen.
- **What a person does** is the whole app on its Fake World, from opening it
  to where the story ends. A test plays each Flow at once, and DevTools plays
  the same ones at a speed to watch. They are in [flows.md](flows.md). An app
  that has not moved over has [Scenes and Moves](#scenes) in their place.
- **A Service's Fake** is checked against the contract the app relies on.
  The checks are written once against the `contract/`, run on the Fake,
  and on `real/` once there is infrastructure to run it on. See
  [Contract tests](#contract-tests).
- **A server's RPC handlers** are tested beside their group, in
  `rpc/<group>/tests/`, asked through a real client: under `server/` in a
  feature with a server half, and at `src/rpc/` in a server package, such
  as Connect's launcher.
- **The whole real program**: a few end-to-end tests, for what only the
  real pieces together can show. Every other test fails closer to its cause.

A bug found in production gets a Story or a Flow that fails without its
fix.

## Story

```ts
import { Story } from '@kestack/kabuki/fake';
import type {
  ExploreOptions,
  Steps,
  StoryRecord,
} from '@kestack/kabuki/fake/types';
```

A Story mounts one Actor as its parent would, with its Input and Props, and
sends it Messages. Its Updates run; its Workers and Commands never do. The
test reports for them, and speaks for its Children with `childEmit`. The
API is Effect UI's: `make`, `start`, `check` and `explore`.

### `Story.make`

```ts
it('removes a computer once the server agrees', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const s = yield* Story.make(Account, {
          input: { email: 'ada@kestack.dev' },
          props: { verified: true },
        });
        s.send({ _tag: 'RemoveAsked', name: 'Mac' }).expectRunning('remove');
        expect(s.state).toEqual({ _tag: 'Removing', name: 'Mac' });
        s.resolve('remove', { _tag: 'Removed', name: 'Mac' });
        expect(s.model.computers).toEqual(['PC']);
        s.resolve('notify', { _tag: 'Noticed' });
      }),
    ),
  ));
```

`Story.make(Actor, { input, props })` is a scoped Effect that gives a
cursor. `mounted` may be left out when the Actor needs neither. Each step
runs at once and returns the cursor, so steps chain:

- `send(message)`: Send a Message, as anyone outside the Actor would.
- `resolve(name, message?)`, or `resolve(name, key, message)` for a Worker
  of `each`: what a running Worker or Command reports. A Command, the
  oldest of that name, is then resolved; a Worker runs on while the
  Actor's data asks for it. Without a key, an `each` Worker's first key
  reports. Throws when nothing of that name, and key, is running.
- `props(next)`: new Props, as the parent hands them after its Update.
- `childEmit(slot, emit)`, or `childEmit(slot, key, emit)` for an `each`:
  as if that Child Emitted it. The slot's `emits` turns it into the Actor's
  Message, which is then Sent. Throws when no Child is there, or the slot
  does not hear it.
- `expectRunning(name, key?)`: a Worker, by name and key, or a Command, by
  name, is running. The oldest Command of that name not yet acknowledged
  is then acknowledged.
- `emitted(emit)`: acknowledge the oldest Emit not yet acknowledged, after
  checking it is this one.

Between steps the test reads `s.state`, `s.model`, `s.children` (the Input
and Props each slot gives its Child now), `s.running` (the Workers wanted,
then the Commands asked for and not resolved), `s.snapshot`, and
`s.current`, all of them with `props`.

It is strict. A step throws, on the line that called it, on a Message the
Schema refuses, on an Update that throws, and while an Emit is not
acknowledged. When the scope closes, the end check fails on an Emit not
acknowledged with `emitted`, and on a Command neither resolved nor
acknowledged with `expectRunning`. It is skipped when the test already
failed. A Message with no rule in the State now is ignored, and that is no
error.

### `Story.start`

The same cursor, with no end check and no scope. Use it to check that a
step throws, or for a quick read:

```ts
expect(() => Story.start(Account, mounted).send({ _tag: 'Broke' })).toThrow(
  /it broke/,
);
```

### `Story.check`

```ts
it('keeps its rules in generated Stories', () =>
  Effect.runPromise(
    Story.check(Connect, mounted, {
      workers: { run: [{ _tag: 'Started' }, { _tag: 'Ended', why: CRASHED }] },
      invariant: ({ state }) => state.tries <= MOST_TRIES,
      runs: 300,
    }),
  ));
```

`Story.check` runs random Stories and dies with the first that fails,
shrunk. Each step sends a Message, or makes one of the other moves:

- `messages`: a Schema, an Arbitrary, or a function of the Model giving
  one. By default, any Message the Actor's Message Schema allows.
- `props`: Props the parent may hand at any step.
- `workers` and `commands`: what each may report, by name, a list or a
  function of the Worker's key or the Command's args. A report is a move
  only while that Worker or Command is running.
- `invariant(record)`: checked after the mount and after every step. It
  fails by returning `false` or throwing, so `expect` works in it.
- `transition({ before, message, after })`: checked on every Update a step
  runs.
- Effect's own check options: `runs`, `seed`, `replay`.

Emits are acknowledged for you. A failure reads:

```text
Story.check: the invariant returned false:

Story.start(Counter, {})
  .send({ _tag: 'Bumped', by: 2 })
  .send({ _tag: 'Bumped', by: 2 })

  state: …
  model: { count: 4 }
  running: nothing

Replay it with { replay: … }
```

The steps are a Story to paste into a test. Pass the `replay` token back
in the options to run that same Story again; a `seed` fixes every run.

### `Story.explore`

```ts
it('keeps its rules in every Story, and runs out of new ones', () => {
  expect(
    Story.explore(Connect, mounted, {
      messages: [],
      workers: {
        run: [{ _tag: 'Started' }, { _tag: 'Ended', why: CRASHED }],
        restart: [{ _tag: 'RestartDue' }],
      },
      invariant: ({ state }) =>
        expect(state.tries).toBeLessThanOrEqual(MOST_TRIES),
      depth: 40,
    }),
  ).toEqual({ states: 29, closed: true });
});
```

`Story.explore` tries every Story up to `depth` steps, breadth first. It
takes the same `props`, `workers`, `commands`, `invariant` and
`transition` as `check`, and:

- `messages`: a list, or a function of the Model giving one. By default,
  every Message in the Shape; see [How explore picks values](#how-explore-picks-values).
  `[]` sends none, so only the other moves are made.
- `depth`: the most steps in one Story.
- `states`: the budget, the most distinct records it reaches; 10,000 by
  default.

Two records are one when their State, Model, Props, placed Children and
what is running are equal; the search goes on from one of them only. It
returns `{ states, closed }`:

- `states`: how many distinct records it reached.
- `closed: true`: a whole level of moves reached no record it had not seen,
  so no Story of any length can reach a new one. The rules hold for every
  order of events, not only up to `depth`.
- `closed: false`: there were still new records at `depth`. The rules hold
  for every Story that long, and nothing is said of longer ones.

On the first failure it throws, with a shortest Story that fails, written
as steps, the same on every run:

```text
Story.explore: the invariant returned false:

Story.start(Door, {})
  .send({ _tag: 'Opened' })
  .send({ _tag: 'Locked' })

  state: { _tag: 'Single' }
  model: { open: true, locked: true }
  running: nothing
```

When the budget runs out it throws too, and claims nothing: "the budget of
10000 states ran out at depth 7 of 20, so nothing is claimed: raise
`states` or lower `depth`".

### How explore picks values

With no `messages`, explore sends every Message in the Shape, once for each
mix of its fields' values. Each field's values are, in order:

1. every value of a Literal, a union of Literals, a boolean, `null` or
   `undefined`;
2. else its Schema's `examples`:
   `Schema.String.annotate({ examples: ['Mac', 'PC'] })`;
3. else it throws, naming the Message and the field: "the Message Typed has
   no values for its field text: give examples on its Schema, or list
   messages".

Give `examples` to every field the code decides on, and keep them few: the
Messages multiply.

### How to make explore close

`closed: true` needs a finite Actor: from some point on, no move makes a
record that is new.

- **Cap a counter where its effect stops changing.** Connect counts its
  restarts only up to nine, where the wait between them reaches an hour and
  grows no more. A counter that runs on keeps every record new.
- **Fixed choices.** Each field takes a few values, from Literals or
  `examples`; each Worker and Command reports from a short list.
- **No clocks or ids in the Model.** A time or a generated id makes every
  record new. Keep them out, or give the explore fixed ones.

When an Actor cannot close, say why in the test's name, and check the
`states` it reached:

```ts
it('keeps its rules in every Story of ten steps: never closed, as each failed try counts up to key the next Worker', () => {
  expect(Story.explore(Server, mounted, { …, depth: 10 })).toEqual({ states: 3764, closed: false });
});
```

### What a Story cannot tell you

- **Only the moves it knows.** A Message, Props or report not given is
  never tried.
- **Only as true as the Fakes.** What a Worker or Command reports stands
  for what a Service answers. A Service that can answer something not
  listed is not tested; the contract tests keep the Fakes, and so these
  lists, honest.
- **Only the rules written.** With no `invariant` or `transition`, a
  passing explore says only that no step threw. Write the rules the Actor
  must keep.

## Flows

What a person does is tested with Flows, in Chrome, on a phone and on a
desktop. One file plays all an app has:

```ts
import { flowTests } from '@kestack/devtools-kabuki/fake-tests';

flowTests(join(import.meta.dirname, '../../fake'), world);
```

- Each group is a `describe` and each Flow a test, so `vitest -t` plays one Flow,
  a group, or a group of groups.
- Flows take no time of their own: an answer of ten seconds is there at once.
- Each leaves a picture of where it ended in `fake/dist/flows/pictures/`.
- It also fails on any error in the page.

How they are written is in [flows.md](flows.md).

## Scenes

For an app that has not moved to Flows. What a person sees is tested with Scenes, on the Fake World: app Scenes
from the root's `scene.opens`, and isolated Scenes, one Actor mounted alone,
from `scene.isolated`. Each Actor writes its own in `scenes/index.ts`. The
app's `src/tests/scenes.test.ts` plays every one, and every
[Move](scenes.md#moves) at speed 0. DevTools plays the same ones by hand.

An app plays them in a real browser, at phone and at desktop size, with
`playEverything` from
[`@kestack/devtools-kabuki/fake-tests`](../../../devtools/kabuki/README.md#an-app-on-its-fakes):

```ts
it('plays every Scene and every Move', async () => {
  const { problems } = await playEverything(fakeFolder, world);
  expect(problems).toEqual([]);
});
```

Where there is no browser, they play headless:

```ts
describe('Connect scenes', () => {
  for (const { id } of Scene.list(world))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(
            Scene.headless(App, world, { input: { app: null }, layer }),
            (stage) => Scene.play(stage, id, { timeout: 3000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
```

A Scene clicks what a person would click, `Step.click(Locator.role('button',
{ name: 'Remove Mac' }))`, and checks the screen with `see`. `scene.send` is
for what no button does. How Scenes and Moves are written
and played is in
[scenes.md](scenes.md).

## Contract tests

Every Service with a `fake/` beside its `real/` has
`services/<name>/tests/contract.test.ts`. Its checks are written once, as a
function of the Service's Layer and a way to change the world, against the
`contract/` alone:

```ts
const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, Tunnel | Scope.Scope>) =>
    Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

  it('fails with TunnelFailed while opening is broken', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* Tunnel;
        yield* control('BreakOpening');
        expect(yield* Effect.flip(open)).toBeInstanceOf(TunnelFailed);
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([tunnel]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('tunnel', control, {}),
  });
});
```

- Check what the app relies on: success, each failure the contract
  declares, and what each control changes.
- On the Fake, `control` runs the Fake's controls. Once the real Service
  has somewhere to run, a `describe('real', …)` passes its Layer and makes
  the same changes for real.
- When the Fake and `real/` disagree, the Fake is fixed, not the test.

A Story's reports and a Scene's world are only as true as the Fakes, so
these tests are what makes them worth trusting.

## Next to Effect UI

Kabuki's `Story` is Effect UI's, for an Actor. Its other words do not map
one to one, and one is a false friend:

| Effect UI | What it is there                              | In Kabuki                                        |
| --------- | --------------------------------------------- | ------------------------------------------------ |
| `Story`   | one component's logic, pure                   | `Story`, the same API                            |
| `Scene`   | one component's view, with no Model to read   | no slot of its own: an isolated Scene with `see` |
| `Play`    | the runtime running, with children and Layers | an app Scene, on the Fake World                  |
| `Case`    | one named state, for a test and the browser   | an isolated Scene, listed in DevTools            |

A Kabuki Scene is not Effect UI's: it runs the app, its Workers and Fakes
included, and checks both its Instance and the screen.

Where Kabuki's `Story` differs, it is because an Actor differs:

- An Actor has Workers, not Subscriptions: `s.running` and
  `expectRunning(name, key?)` say what is wanted, and `resolve` reports for
  a Worker as for a Command.
- `resolve`, `workers` and `commands` name a Worker or Command by its
  name, not by its definition.
- `props(next)` and `childEmit(slot, emit)` stand for the parent and the
  Children.
