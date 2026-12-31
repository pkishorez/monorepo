# Scenes and Moves

**[Flows](flows.md) replace both.** What is here is for an app that still has
them, until it moves over. Write nothing new with them. What it says of
[Locators](#on-the-screen) holds for Flows too.

A **Scene** is one moment in an app's life in fake mode: what happens, and
what must then be true. A **Move** is what may happen now, from wherever the
app is. A Scene is for tests, and for jumping to a place at once. A Move is for
watching: it plays on the app you are looking at, at the speed a person would.

|               | Scene                           | Move                                  |
| ------------- | ------------------------------- | ------------------------------------- |
| Starts from   | the app opened anew             | the app as it is                      |
| Runs          | the whole path to it, at once   | its own steps, with gaps between them |
| Checks        | `expect` and `see`              | nothing: you watch it                 |
| Write one for | each place that must look right | each thing that can happen in a State |
| Lives in      | `actor-*/scenes/index.ts`       | `actor-*/moves/index.ts`              |

Scenes form a tree that follows the Actor tree, from the ways the app is
opened. Read from an opening, one path is a story: "Opens Connect for the first
time, then the sign-in service goes down, then chooses Google."

Both are played the same three ways:

1. by a test, every Scene and every Move;
2. by a person, from DevTools: one click puts the app at a Scene, or plays a
   Move;
3. by an agent, through DevTools' MCP tools.

They exist only in fake mode: only a FakeWorld can be built anew and driven.

## Steps

What both are made of. Import them from `@kestack/kabuki/fake`.

| Step                                   | What it does                                            | In     |
| -------------------------------------- | ------------------------------------------------------- | ------ |
| `signIn.do.SignInAs(ada)`              | Runs a Fake's control, its payload typed                | both   |
| `Step.click(locator)`                  | Clicks something on the screen                          | both   |
| `Step.type(locator, text)`             | Types into a field                                      | both   |
| `Step.on('mac', step)`                 | Runs a control of that [Machine](../CONTEXT.md)'s Fake  | both   |
| `Step.control(fake, control, payload)` | Runs a control by name, when there is no Fake to import | both   |
| `scene.send(message)`                  | Sends a Message no button does                          | Scenes |
| `scene.props(props)`                   | New Props, for an Actor mounted alone                   | Scenes |
| `Step.gap(seconds)`                    | Lets the person watch                                   | Moves  |

`fake.do` holds a step for each control of a Fake, and `fake.now(world)` reads
its state. Neither runs anything itself.

**Nothing but a gap takes time.** A Fake answers at once, or holds its answer
until a control lets it go. So a Scene is always instant, and a Move at speed 0
is too.

## Moves

A Move is worked out from where the app is, so one is offered only when it can
be played:

```ts
import { Locator, Move, Step } from '@kestack/kabuki/fake';

const google = Step.click(
  Locator.role('button', { name: 'Continue with Google' }),
);

export const moves = [
  Move.for(CloudUi, ({ _tag }, world) => [
    _tag === 'SignedOut' &&
      !signIn.now(world).isAway &&
      Move.make(
        'Signs in as Ada, all the way',
        [google, Step.gap(1.4), signIn.do.SignInAs(ada)],
        { about: 'Google, Cloud, the download, and Connect opens' },
      ),
    _tag === 'SigningIn' && Move.make('Closes Google', [signIn.do.Cancel()]),
  ]),
  ...connectScreenMoves,
];
```

- `Move.for(Actor, possible)` is a pure function of a live Instance, the one its
  View reads, and of the world. It runs again after each change, for each
  Instance of that Actor. `false` in its list is no Move.
- **Use the same function the View uses** to tell the Actor's cases apart, from
  its `shared/`, never a second way of telling them.
- A flow is a Move with a gap between its steps. DevTools shows its steps, and
  lists a Move without one as an event.
- One Move may put things right first, so that it always ends where its name
  says: restore the network, then sign in.
- A step waits for what it needs: a click for its element, a control for the
  Fake to take it. It fails, saying why, after 8 seconds.
- Its id is the Actor's name and its own, `CloudUi/closes-google`, and
  `/2`, `/3` for later Instances. Two of one name in one Instance throw.

`FakeWorld.make(fakes, { scenes, moves })` holds them.
`Move.possible(runtime, world.moves, now)` lists what can be played, where `now`
is each Fake's state by name. `Move.play(stage, steps, { speed })` plays one:
`speed` 1 waits each gap as written, 3 makes them three times as long, and 0
leaves them out.

## Writing them

```ts
import { Scene } from '@kestack/kabuki/fake';

import { accounts, ada } from '../../fakes/index.ts';

const scene = Scene.for(Device);

export const scenes = [
  scene.opens('Opens Connect for the first time', {
    expect: (device) =>
      device._tag === 'SignedOut' && device.state.accounts.length === 0,
    next: [
      scene('chooses Google', {
        steps: [scene.send({ _tag: 'GoogleChosen' })],
        expect: (device) =>
          device._tag === 'SignedOut' && device.state.busy === 'google',
        next: [
          scene('gives up', {
            steps: [accounts.do.Cancel()],
            expect: (device) =>
              device._tag === 'SignedOut' && device.state.busy === null,
          }),
          scene('signs in as Ada', {
            steps: [accounts.do.SignInAs(ada)],
            expect: (device) => device._tag === 'SignedIn',
            next: [scene.child('account', accountScenes)],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens Connect while the sign-in service is slow', {
    steps: [accounts.do.SetAuthWorker({ authWorker: 'slow' })],
    expect: (device) => device._tag === 'Checking',
    next: [
      scene('the sign-in service answers', {
        steps: [accounts.do.SetAuthWorker({ authWorker: 'answering' })],
        expect: (device) => device._tag === 'SignedOut',
      }),
    ],
  }),
];
```

- `Scene.for(Actor)` takes the built Actor and gives `scene`, typed by it.
  `Scene.for(Actor, { view: ActorView })` also gives its View, so a
  browser can draw it alone. See [Isolated Scenes](#isolated-scenes).
- `scene(name, { about?, steps?, expect?, next? })` makes one Scene, and
  `scene.opens(name, { … })` makes an opening. An opening's
  name says how the app is opened, "Opens Connect while offline"; every
  other name is one thing that happens next, in the present tense, so a
  path reads "…, then chooses Google, then signs in as Ada". The user is
  the subject a name leaves out; anything else is named: "the sign-in
  service slows down".
- `about` says why the Scene is there, in a sentence or two, for whoever
  picks it from a list of Scenes; leave it out when the name says enough.
- Depth before breadth: a Scene lists at most three next Scenes. When
  more may follow, they go under the change in the world they share, so
  each level offers a few choices and a path reads as a story.
- **Steps** are the only way a Scene acts:
  - `scene.send(message)` Sends to this Scene's Instance;
    `scene.send(slot, message)` or `scene.send(slot, key, message)` to one of
    its Children. Messages are typed by the Actor's.
  - A Fake's control, `accounts.do.SignInAs(ada)`. A Scene never sets a
    Fake's state: every change to the world is a control, so the cause of
    what follows is always shown.
  - `Step.click(locator)` and `Step.type(locator, text)` act on the
    screen, as a person would. See [On the screen](#on-the-screen).
  - `scene.props(props)` hands new Props to an Actor mounted alone. See
    [Isolated Scenes](#isolated-scenes).
- **`expect`** is one predicate on this Scene's Instance, typed by its Actor:
  its `_tag`, `state`, `model`, `props`, `data` and `children`, all the way
  down. Checking `_tag` narrows `state` and `children` together. The State is
  not special: it is checked here like everything else. Its second argument
  is the world, each Fake's state now by its name, for what happens outside
  the app, such as the data it deleted: `databases.now(world)` reads one
  Fake's, typed.
- **`see`** lists what must then be on the screen, and **`emitted`** what an
  Actor mounted alone must have Emitted. Both are checked with `expect`.
- **`next`** lists what may follow: this Actor's Scenes, and
  `scene.child(slot, scenes)` (or `scene.child(slot, key, scenes)` for an
  `each` slot) for a Child's own Scenes, played on that Child's Instance.
- In a routed app, `scene.route('Project', scenes)` goes on into the Actor
  of a Route under this one, by the Route's name. A Scene before it moves
  there, by a Message as the user would; the Scenes play on the Instance the
  URL shows.
- The root Actor exports a list of **openings**, the ways the app is opened:
  for the first time, while offline, while the sign-in service is slow. Each
  is written with `scene.opens`, the only way to write one, and only there:
  making the FakeWorld fails, naming the Scene, when an entry of the list is
  a plain `scene(…)`, or when `scene.opens` is used anywhere below it. An
  opening's steps run on the world before the app starts, so the app's first
  check already sees them; they are controls alone, and an opening that
  Sends is a type error, and fails when played. Its `expect` and `next` run
  on the opened app, as any Scene's do. Every other Actor exports a list, the
  ways things go once it exists. A Child's Scenes never name its parent: the
  parent decides where they apply.
- An opening plays on the Instance of its own Actor: the root when the root
  is that Actor, else the first Instance down from the root that is one, as
  the page a Router holds is in a routed app. Its Scenes' Children, Sends
  and `expect`s are then that Instance's, and a Report gives real
  Paths. With no such Instance in the app, the play fails and says so.
- A Scene lives in the lowest Actor that can see every Child it sends to and
  checks.
- Sibling Scenes have unique names, openings too, and one Scene places a
  Child's slot (and key) once. A Scene's id is the path of names from its
  opening, each made a slug, a Child's slot (and key) included:
  `opens-connect-for-the-first-time/chooses-google`,
  `opens-connect-signed-in-as-ada/account/…`, `…/computers:mac/…`.

An app gives its openings to its FakeWorld:
`FakeWorld.make(fakes, { scenes })`. Only the file that makes the FakeWorld
imports Scenes and Moves, so they never reach a production build.

## Isolated Scenes

An isolated Scene mounts one Actor alone, as the root of a Runtime of its own:
a Mac's row without the app around it, signed in, online.

```ts
import { Mac, MacView } from '../index.ts';

const scene = Scene.for(Mac, { view: MacView });

export const scenes = [
  scene.isolated('Online, as Ada', {
    input: { name: 'mac' },
    props: { online: true },
    steps: [accounts.do.SignInAs(ada)],
    next: [
      scene('removes it', {
        steps: [Step.click(Locator.role('button', { name: 'Remove mac' }))],
        emitted: [{ _tag: 'Removed', name: 'mac' }],
      }),
      scene('goes offline', {
        steps: [scene.props({ online: false })],
        see: [Locator.role('button', { name: 'Remove mac' }).disabled()],
      }),
    ],
  }),
  scene('is renamed', { … }),
];
```

- `scene.isolated(name, { input, props, … })` takes the Input and Props its
  parent would give. Its steps are controls, run before the Actor starts, as
  an opening's are.
- In a browser, the Actor is drawn with the View `Scene.for` was given, in
  place of the app's root. The scenes file imports its own Actor's
  `index.ts` for it; nothing else maps an Actor to its View. Without one,
  playing it in a browser fails: "give Scene.for(Mac, { view }) to draw it
  alone". Headless, it plays all the same.
- It goes at the top of a Child's own list, the one its parent places with
  `scene.child`. Inside the app, `scene.child` skips it and plays the rest.
  The world walks the tree from the openings and keeps every isolated Scene
  it reaches, at any depth, inside other isolated Scenes too, each once.
- The root's list has none: the root mounted alone is the app, so its
  Scenes are openings. Making the world fails, naming the Scene, when
  `scene.isolated` is at the top of the root's list, or anywhere but the top
  of a Child's list.
- Its id is the Actor's name and its own slug, `Mac:online-as-ada`, and the
  Scenes under it follow, `Mac:online-as-ada/removes-it`. `Scene.list` gives
  each Scene's `kind`, `app` or `isolated`, and so does a Report.
- Nothing above it Provides: each Capability its tree needs comes from the
  world's Layer, so a Fake gives it. Playing one that needs a Capability the
  world does not give fails, naming the Capability.
- Its Emits go to no parent: they are recorded. `emitted` checks that the
  ones recorded so far include those listed, in order, others between them.
- `scene.props(props)` hands the Actor new Props, as its parent would after
  an Update: `runtime.setProps`. Its rules do not run.
- `emitted` and `scene.props` are for the Actor mounted alone: in the app,
  or on a Child below it, they fail, saying so.

## On the screen

A Scene can act on and check what the Views draw, as a person would.

```ts
import { Locator } from '@kestack/kabuki/fake';

scene('renames it', {
  steps: [Step.type(Locator.label('Name'), 'pc')],
  see: [
    Locator.role('heading', { name: 'pc' }),
    Locator.role('button', { name: 'Remove pc' }),
    Locator.label('Name').hasValue('pc'),
    Locator.text('Saving…').absent(),
  ],
});
```

- A **Locator** finds what a person finds: `Locator.role(role, { name })` by
  ARIA role and accessible name, `Locator.label(text)` by its label,
  `Locator.text(text)` by its text. The first one in the page's order is the
  one.
- The role is the one written, `role="alert"`, or the one a common element
  has: `button` (and `<input type="button">`), `link` (`<a href>`),
  `textbox` (`<input>` of text, email, search, tel or url, and `<textarea>`),
  `checkbox`, `heading` (`<h1>`–`<h6>`), `dialog` and `status` (`<output>`).
  The name is `aria-label`, else `aria-labelledby`, else its `<label>`, else
  its text, without what is `aria-hidden`. Spaces are made single, and hidden
  elements are left out, and so is what is kept closed, `inert` and
  `visibility: hidden`. It is
  no full accessibility engine: find things the simple way.
- **`see`** lists what must be on the screen: a Locator alone means it is
  there; `.disabled()`, `.absent()`, `.hasText(text)` and `.hasValue(value)`
  ask more. It is checked with `expect`, and waits the same way, again on
  each change to the screen.
- `Step.click(locator)` clicks what the Locator finds, with a real `click`
  event; `Step.type(locator, text)` puts `text` in the field in place of
  what it held, with real `input` and `change` events. Each waits for its
  element, then fails, saying why, when it is not there, is disabled, is
  `inert`, or is not a field.
- What sits inside `[data-outside-app]` is not the app's, so a step on the page
  never finds it. DevTools marks its own button and card so.

### Headless or in the browser

View steps and `see` need a screen. In the browser, DevTools plays them on the
page. A headless Stage has none, and they fail with "needs a screen: play it
in the browser"; they never pass unseen.

A test with a DOM, such as jsdom, gives `Scene.headless` a screen: the
element to look in, and how to draw a Runtime into it. The Runtime is the
app's, or the Actor's mounted alone; `runtime.actor` says which.

```ts
const stage = yield* Scene.headless(App, world, {
  screen: {
    element,
    draw: (runtime) => root.render(<Kabuki of={runtime} view={MacView} />),
  },
});
```

The app is drawn the first time a step or `see` needs the screen, and again
when the play ends.

In the browser, `Scene.stage` opens an isolated Scene's Actor alone with
`AppRuntime.reopen({ alone })`: the app's Runtime is let go, the world built
again, and a Runtime of that Actor is drawn with its View where the app's
root was. DevTools stays attached and shows it. The next play of an app
Scene, or any reopen without `alone`, draws the app again.

## Playing one

`Scene.play(stage, id)` plays the path to one Scene on a Stage: the
FakeWorld, and a way to open the app on it. `Scene.stage(app, world)` is an
app's in a browser, from its `AppRuntime`; `Scene.headless(app, world)` is
a test's, where `app` is the root Actor of an app that is not routed, or
what `Router.mount` gives for a routed one, with the URL it starts at:
`Scene.headless(App, world, { url: '/' })`.

1. **Open the app** as a page load would, or, for an isolated Scene, mount
   its Actor alone in the same way: the last Runtime let go, and the
   world's build with it; the world built anew, told it is `Playing`, and
   every service built over it starts anew; the opening's controls run on
   it; then a new Runtime from init, started. In a
   browser the app's Attachments, DevTools among them, stay attached, and an
   Actor alone is drawn with its View in place of the app.
2. For each Scene on the path, the opening first:
   1. run its steps in order, each once the app is settled from the one
      before (an opening's ran before the app started);
   2. check its `expect`, `see` and `emitted` together: once the app has
      settled after its steps, then again on each later Snapshot, each
      change to a Fake's state and each change on the screen until they
      hold, failing after a timeout, 1 second by default. A State the app
      only passes through is never checked; one a Fake holds is.
3. **Report**: each Scene on the path, each step, and the first failure: the
   step and why (an opening that Sends, a Message refused, a control
   refused, a Child not there), or the `expect` that never held, with the
   Instance as it was.

In a browser an app opened for a play is drawn when the play ends, or sooner,
when a step or `see` needs the screen. Until then the page keeps what it
showed.

After a Scene is played, the app is the person's or the agent's to drive. An
opening whose control is refused still opens the app in a browser.

A State the app only passes through, such as Checking, cannot be checked:
to check it, or stay in it, a Fake must hold it until a control lets it go.

## Fakes that remember

Each play builds the world anew, so a Fake that remembers its state across
page loads, saved to IndexedDB, say, and loaded as its Layer is built, would
bring back what the last play left. Its Layer reads `FakeWorld.Playing`, a
`Context.Reference` that is `true` in a build made to play a Scene and
`false` otherwise, and loads nothing it remembered while it is `true`; it may
still save.

```ts
layer: (state) =>
  Layer.effect(
    Accounts,
    Effect.gen(function* () {
      if (!(yield* FakeWorld.Playing)) yield* loadInto(state);
      yield* saveEachChange(state);
      return accountsOver(state);
    }),
  ),
```

## Inside fake

Why the code is as it is.

- **A Fake holds no state.** It is a description; each build of a FakeWorld's
  Layer makes the state anew. Building the Layer again starts a second world
  beside the first. `fakes` and `control` follow the newest one still open,
  then the one before it.
- **The app's work is run by the Scene, not by a timer.** Effect gives each
  fiber's next task to a Scheduler, which in a browser uses `setTimeout`, at
  least 4ms each time. A Stage gives the app a Queue instead: after each step
  the Scene runs what is in it, at once, until it is empty. A Fake that answers
  at once costs no wait.
- **Settled** means the Queue is empty, and still empty after the page has had
  one turn, so promises already answered are read. It never waits for a sleep
  or for IndexedDB; an `expect` does, until it holds. So a Fake should answer
  as fast as it can, and wait only where the wait is the point.
- **A match counts only once the app settles in it.** While it only passes
  through a State that matches, the Scene goes on waiting. One deadline covers
  settling and testing, so the timeout in the Report is the whole wait. The
  wait uses the real clock, whatever Clock the app runs on.
- **Two Scenes with one id throw when the world is made,** not when one is
  played, and so does an opening not written with `scene.opens`, or one
  written with it below the top.
- **`Fake.control` takes the state's Schema only for its type.** TypeScript
  does not carry `state` from `Fake.make`'s argument into a call written inside
  it, so a control that named only its payload would see its state as `unknown`.
- **A Fake may use only the Fakes listed before it,** so the types count what
  is still needed in order.
