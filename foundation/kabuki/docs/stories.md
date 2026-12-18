# Stories

A Story is one moment in an app's life in fake mode: what happens, and what
must then be true. Stories form a tree that follows the Actor tree, from the
ways the app is opened. Read from an opening, one path is a story: "Opens
Connect for the first time, then the sign-in service goes down, then
chooses Google."

The same Stories are played four ways:

1. by a test, with no browser, every path one test;
2. by a person, from DevTools' Stories panel: one click puts the app there;
3. by an agent, through `kabuki_stories` and `kabuki_play`;
4. by `devtools kabuki <url> --shots`, which saves a picture of each.

Stories exist only in fake mode: only a FakeWorld can be built anew and
driven.

## Writing them

```ts
import { Story } from '@kestack/kabuki/fake';

const story = Story.for(Device);
const slow = Story.control('accounts', 'SetAuthWorker', { authWorker: 'slow' });
const answering = Story.control('accounts', 'SetAuthWorker', {
  authWorker: 'answering',
});

export const stories = [
  story('Opens Connect for the first time', {
    expect: (device) =>
      device._tag === 'SignedOut' && device.state.accounts.length === 0,
    next: [
      story('chooses Google', {
        steps: [story.send({ _tag: 'GoogleChosen' })],
        expect: (device) =>
          device._tag === 'SignedOut' && device.state.busy === 'google',
        next: [
          story('gives up', {
            steps: [Story.control('accounts', 'Cancel', {})],
            expect: (device) =>
              device._tag === 'SignedOut' && device.state.busy === null,
          }),
          story('signs in as Ada', {
            steps: [Story.control('accounts', 'SignInAs', ada)],
            expect: (device) => device._tag === 'SignedIn',
            next: [story.child('account', accountStories)],
          }),
        ],
      }),
    ],
  }),
  story('Opens Connect while the sign-in service is slow', {
    steps: [slow],
    expect: (device) => device._tag === 'Checking',
    next: [
      story('the sign-in service answers', {
        steps: [answering],
        expect: (device) => device._tag === 'SignedOut',
      }),
    ],
  }),
];
```

- `Story.for(Actor)` takes the built Actor and gives `story`, typed by it.
- `story(name, { about?, steps?, expect?, next? })` makes one Story. An opening's
  name says how the app is opened, "Opens Connect while offline"; every
  other name is one thing that happens next, in the present tense, so a
  path reads "…, then chooses Google, then signs in as Ada". The user is
  the subject a name leaves out; anything else is named: "the sign-in
  service slows down".
- `about` says why the Story is there, in a sentence or two, for whoever
  picks it from a list of Stories; leave it out when the name says enough.
- Depth before breadth: a Story lists at most three next Stories. When
  more may follow, they go under the change in the world they share, so
  each level offers a few choices and a path reads as a story.
- **Steps** are the only way a Story acts, and there are two kinds:
  - `story.send(message)` Sends to this Story's Instance;
    `story.send(slot, message)` or `story.send(slot, key, message)` to one of
    its Children. Messages are typed by the Actor's.
  - `Story.control(fake, control, payload)` runs a Fake's control, by name.
    A Story never sets a Fake's state: every change to the world is a
    control, so the cause of what follows is always shown.
- **`expect`** is one predicate on this Story's Instance, typed by its Actor:
  its `_tag`, `state`, `model`, `props`, `data` and `children`, all the way
  down. Checking `_tag` narrows `state` and `children` together. The State is
  not special: it is checked here like everything else. Its second argument
  is the world, each Fake's state now by its name, for what happens outside
  the app, such as the data it deleted. A Story never imports a Fake, so
  each state is `unknown`: decode what it reads with a Schema of its own,
  `Schema.decodeUnknownSync(Stored)(world.databases)`.
- **`next`** lists what may follow: this Actor's Stories, and
  `story.child(slot, stories)` (or `story.child(slot, key, stories)` for an
  `each` slot) for a Child's own Stories, played on that Child's Instance.
- In a routed app, `story.route('Project', stories)` goes on into the Actor
  of a Route under this one, by the Route's name. A Story before it moves
  there, by a Message as the user would; the Stories play on the Instance the
  URL shows.
- The root Actor exports a list of **openings**, the ways the app is opened:
  for the first time, while offline, while the sign-in service is slow. An
  opening's steps run on the world before the app starts, so the app's first
  check already sees them; they are controls alone, and an opening that
  Sends is a type error, and fails when played. Its `expect` and `next` run
  on the opened app, as any Story's do. Every other Actor exports a list, the
  ways things go once it exists. A Child's Stories never name its parent: the
  parent decides where they apply.
- An opening plays on the Instance of its own Actor: the root when the root
  is that Actor, else the first Instance down from the root that is one, as
  the page a Router holds is in a routed app. Its Stories' Children, Sends
  and `expect`s are then that Instance's, and a Report gives real
  Paths. With no such Instance in the app, the play fails and says so.
- A Story lives in the lowest Actor that can see every Child it sends to and
  checks.
- Sibling Stories have unique names, openings too, and one Story places a
  Child's slot (and key) once. A Story's id is the path of names from its
  opening, each made a slug, a Child's slot (and key) included:
  `opens-connect-for-the-first-time/chooses-google`,
  `opens-connect-signed-in-as-ada/account/…`, `…/computers:mac/…`.

An app gives its openings to its FakeWorld:
`FakeWorld.make(fakes, { stories })`. Only the file that makes the FakeWorld
imports Stories, so they never reach a production build.

## Playing one

`Story.play(stage, id)` plays the path to one Story on a Stage: the
FakeWorld, and a way to open the app on it. `Story.stage(app, world)` is an
app's in a browser, from its `AppRuntime`; `Story.headless(app, world)` is
a test's, where `app` is the root Actor of an app that is not routed, or
what `Router.mount` gives for a routed one, with the URL it starts at:
`Story.headless(App, world, { url: '/' })`.

1. **Open the app** as a page load would: the last Runtime let go, and the
   world's build with it; the world built anew, told it is `Playing`, and
   every service built over it starts anew; the opening's controls run on
   it; then a new Runtime from init, started. In a
   browser the app's Attachments, DevTools among them, stay attached.
2. For each Story on the path, the opening first:
   1. run its steps in order, each once the app is settled from the one
      before (an opening's ran before the app started);
   2. check its `expect`: once the app has settled after its steps, then
      again on each later Snapshot and each change to a Fake's state until
      it holds, failing after a timeout,
      1 second by default. A State the app only passes through is never
      checked; one a Fake holds is.
3. **Report**: each Story on the path, each step, and the first failure: the
   step and why (an opening that Sends, a Message refused, a control
   refused, a Child not there), or the `expect` that never held, with the
   Instance as it was.

In a browser an app opened for a play is drawn once, when the play ends. Until
then the page keeps what it showed.

After a Story is played, the app is the person's or the agent's to drive. An
opening whose control is refused still opens the app in a browser.

A State the app only passes through, such as Checking, cannot be checked:
to check it, or stay in it, a Fake must hold it until a control lets it go.

## Fakes that remember

Each play builds the world anew, so a Fake that remembers its state across
page loads, saved to IndexedDB, say, and loaded as its Layer is built, would
bring back what the last play left. Its Layer reads `FakeWorld.Playing`, a
`Context.Reference` that is `true` in a build made to play a Story and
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
- **The app's work is run by the Story, not by a timer.** Effect gives each
  fiber's next task to a Scheduler, which in a browser uses `setTimeout`, at
  least 4ms each time. A Stage gives the app a Queue instead: after each step
  the Story runs what is in it, at once, until it is empty. A Fake that answers
  at once costs no wait.
- **Settled** means the Queue is empty, and still empty after the page has had
  one turn, so promises already answered are read. It never waits for a sleep
  or for IndexedDB; an `expect` does, until it holds. So a Fake should answer
  as fast as it can, and wait only where the wait is the point.
- **A match counts only once the app settles in it.** While it only passes
  through a State that matches, the Story goes on waiting. One deadline covers
  settling and testing, so the timeout in the Report is the whole wait. The
  wait uses the real clock, whatever Clock the app runs on.
- **Two Stories with one id throw when the world is made,** not when one is
  played.
- **`Fake.control` takes the state's Schema only for its type.** TypeScript
  does not carry `state` from `Fake.make`'s argument into a call written inside
  it, so a control that named only its payload would see its state as `unknown`.
- **A Fake may use only the Fakes listed before it,** so the types count what
  is still needed in order.
