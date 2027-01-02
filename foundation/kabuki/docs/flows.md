# Flows

A **Flow** is what a person does with the app, from opening it to where the
story ends, played in full on its Fakes: "Asks for a plan, leaves while Claude
writes, and comes back to it."

One Flow has two uses:

- **Instant**, it is a test. Nothing waits in real time, and everything but the
  Fakes is real.
- **At a speed**, from 0.5 to 3, a person watches it: how the app opens is over at once,
  then each Step takes as long as a person needs to follow it.

| Word        | What it is                                                                                    |
| ----------- | --------------------------------------------------------------------------------------------- |
| **Place**   | Where the app is, read from one Actor: "the chats", "the chat “Plan my week”"                 |
| **Opening** | One way the app is opened, and the Place it is then in                                        |
| **Step**    | One whole interaction: it starts in a Place, does a few acts, and ends in a Place             |
| **Act**     | One thing a Step does: a tap, words typed, waiting to see something, or what the outside does |
| **Flow**    | A name, an opening, and the Steps after it, in order                                          |
| **Group**   | Flows that belong together, and groups of them                                                |

## Writing one

A Flow is a list, read from top to bottom:

```ts
Flow.make('Asks something else while Claude writes', [
  noChats,
  startsReading(week),
  leavesItWriting(week),
  asks(dinner),
  leaves(dinner),
  opens(week),
  readsOn(week),
]);
```

`noChats` is how the app opens. The rest are Steps, each written once and used
by many Flows:

```ts
import { Act, Flow, Locator } from '@kestack/kabuki/fake';

const { label, role, text } = Locator;

const chats = Flow.place(
  Assistant,
  'the chats',
  (self) => self.props.chatId === null,
);
const inChat = ({ prompt }: Ask) =>
  Flow.place(
    Assistant,
    `the chat “${prompt}”`,
    (self) => self.data.chat?.title === prompt,
  );

const noChats = Flow.opens('Opens the Assistant, with no chats yet', {
  at: chats,
  see: [text('What can I do for you?')],
});

const startsReading = ({ prompt, about, answer, begins }: Lasting) =>
  chats.step(`Asks “${prompt}”, and starts to read`, {
    about,
    do: [
      codingAgents.do.Answer({ parts: answer }),
      Act.type(label('Ask the Assistant'), prompt),
      Act.click(role('button', { name: 'Start a chat' })),
      Act.waitFor(text(begins)),
    ],
    to: whileWriting({ prompt }),
    see: [role('button', { name: 'Stop the Assistant' })],
    gives: [`the chat “${prompt}”`, `an answer under way in “${prompt}”`],
  });

export const flows = Flow.group('Assistant', {
  several: Flow.group('Several chats', { … }),
});
```

- **A Step is a function when it takes something**: what is asked, or which
  chat. A common beginning is a list too: `[...withTodos, asks(list)]`.
- **A Step is what a person would call one thing.** Asking and reading the answer
  is one. It is two only when something happens in between.
- **Two things at once is one Step ending before what it began does.** Claude
  still writes when `startsReading` ends.
- **What is shown is what is said.** A Step never hurries past a screen: opening a
  chat and going back are two.
- **`do`** is what happens, in order, and **`see`** is what must then be on the
  screen. **`about`** says what goes on around it, such as "It thinks
  first, then answers".
- **What goes in lives beside the Flows, under a short name**: `week` holds what is
  asked, what Claude answers and how it ends, so a Flow stays readable.
- **`starts`**, on an opening, says how things are as the app opens, in a few words:
  `starts: 'Ada signed in, one Computer'`. DevTools shows it under each Flow.
- **`url`** opens a routed app somewhere. An opening's `do` holds only Fakes'
  controls, run before the app starts.
- A Step's name says all that tells it from the others of its Place. Two
  different ones with one name throw, and so do two openings.
- Its id is the Place and its name, `the-chats-assistant/opens-dinner`. A Flow's
  is its groups' keys and its own, `assistant/chats/talking/first-chat`.

- **`Flow.happy`** in place of `Flow.make` marks a Flow as the happy path: one journey
  through one screen, in which all goes well. It goes on from step to step, so whoever
  watches sees nothing twice. DevTools can list these alone. What is refused, lost or
  tried again is a Flow of its own, and a Flow the journey covers in full is not needed.

### Acts

| Act                            | What it does                                                    |
| ------------------------------ | --------------------------------------------------------------- |
| `Act.click(locator)`           | Taps it                                                         |
| `Act.hold(locator)`            | A long press, or a right-click                                  |
| `Act.type(locator, text)`      | Types it in place of what the field held                        |
| `Act.choose(locator, files)`   | Picks these `File`s in a file field, as in the phone's picker   |
| `Act.paste(locator, files)`    | Pastes these `File`s                                            |
| `Act.drop(locator, files)`     | Drags these `File`s over it, and drops them                     |
| `Act.scroll(locator, screens)` | Scrolls it by so many of its heights, up when below 0           |
| `Act.waitFor(seen)`            | Waits until it is seen, 30 seconds of the world's clock at most |
| `fake.do.Control(payload)`     | What the outside does                                           |
| `Act.on(machine, control)`     | The same, on one [Machine](../CONTEXT.md)'s Fake                |

### On the screen

`see`, and an act that touches something, find it as a person does:

```ts
see: [
  role('heading', { name: 'pc' }),
  label('Name').hasValue('pc'),
  text('Saving…').absent(),
];
```

- A **Locator** is `Locator.role(role, { name })`, by ARIA role and accessible
  name, `Locator.label(text)`, by its label, or `Locator.text(text)`.
- The role is the one written, `role="alert"`, or the one a common element
  has: `button` (and `<input type="button">`), `link` (`<a href>`),
  `textbox` (`<input>` of text, email, search, tel or url, and `<textarea>`),
  `checkbox`, `heading` (`<h1>`–`<h6>`), `dialog`, `status` (`<output>`) and
  `form` (a `<form>` with a label).
- The name is `aria-label`, else `aria-labelledby`, else its `<label>`, else
  its text, without what is `aria-hidden`. Spaces are made single. It is no full
  accessibility engine: find things the simple way.
- What is hidden is not found, and neither is what is kept closed, `inert` and
  `visibility: hidden`.
- A Locator alone in `see` means it is there. `.disabled()`, `.absent()`,
  `.hasText(text)` and `.hasValue(value)` ask more.
- **An act needs what a person needs.** There must be one of it, not disabled,
  not `inert`, and with nothing over it; it is scrolled into sight first, with a `wheel`
  event, as a person's scroll has.
- What sits inside `[data-outside-app]` is not the app's, and is never found.
  DevTools marks its own button and card so.

## A Flow can't be wrong

Nobody can go back to the list and then type in the chat. Three things see to
it:

1. **Places and facts.** A Step starts in a Place. It says what it `needs`, what
   must not be there, `unless`, and what it `gives` and `ends`, each a short
   phrase: `an answer under way in “Plan my week”`. A Step that does not fit
   throws as the Flow is made, and is never offered to someone picking.
2. **The app.** After each Step the app must be in the Place it says, with
   `see` on the screen. An act waits until what it needs is there and can be
   used.
3. **The tests** play every Flow.

A fact is about one thing: `a question in “Book me a train”`, never `a question`.
Otherwise a Step is offered where it can't happen.

## Component states

Some parts of an app deserve a look in every state they can be in, such as the bar one
writes and talks in. **Component states** list them, for one Actor:

```ts
export const bar = Flow.states('The bar', Composer, {
  at: noChats,
  states: [
    { name: 'Empty' },
    { name: 'Typing', model: { text: 'Plan my week', isTyping: true } },
    { name: 'No microphone', props: { hasMicrophone: false } },
    { name: 'Talking', state: { _tag: 'Talking', ...said } },
    {
      name: 'Another agent',
      props: { drawer: 'Model' },
      children: { model: { model: { tab: 'codex' } } },
    },
  ],
});
```

- **Three words, three questions.** Component states: does this one piece look and move
  right? A Flow: can a person do this? A Scenario: do the real apps work together?
- **`at`** opens the app once, where this Actor is. From then on only this Actor and its
  Children change.
- **A state is data**: what differs from how the Actor is there, in its `model`, `state`,
  `props` or `children`. Each begins from there, not from the one before it.
- **What can't be given here is not the Actor's yet.** Whether something is open, picked or
  being typed in is the Actor's, never a `useState`. Whoever gives a part of the screen a name as a
  state moves it there.
- **They play in the order listed**, each for two seconds, so put side by side what changes into
  each other: the change is watched too.
- **A tap works**, as the Actors answer it. No Worker or Command runs, so nothing is saved or sent.
- **Only for a component with many states that matter.** A button needs none.
- They sit in the groups among the Flows and are played by `flowTests`. Instant, a state fails
  when its Actor can't hold it or its View throws.

## Time

A world has one clock. The app, its servers, its Fakes and the one playing all
sleep on it.

- **A Flow holds no delay.** It says what happens, and waits for what it sees. To
  look longer, play it slower.
- **The pace is set once, for each small thing**, so that it can be seen: the one
  who shows it sets how long a person reads, and how their hands go, press and type,
  and a Fake how its words stream and how long its work takes, with `Effect.sleep`. No single wait
  is longer than 2 seconds.
- **Watching is read, then act, then see.** What is new on the screen stays long enough to
  be read before the next act, never over 1.5 seconds, and a Step is over, told as `isDone`,
  once all it must show is there. Everything else waits only for what really takes
  time, such as an animation, an answer that streams, or a line that connects again.
- **Each act is shown by DevTools** in words. A control says the `title` of its payload, or else
  its `description`: write what the outside does, `Gives the line back`.
- **A Step's name is shown by DevTools** before it plays. What it says must
  then be seen: a Step that opens something also says that it is no longer loading.
- **What is not watched is not shown as if it were.** Played from a later Step, or from one of its acts, those before
  it are over at once, told as `isSettingUp`.
- **Typing never takes more than 1.5 seconds**, however long the text. It comes in three
  parts at most, never letter by letter.
- **A Step ends the same at every speed.** When what it sees depends on how soon it
  comes, the Step before it waits for what must have happened by then.
- **Instant, time stands still** but while a Step waits. It then goes on a
  little at a time, after the app and the page had their turn, so what happens
  comes in the same order at every speed.
- What is not on the clock is real: IndexedDB, animations, `Date.now()`. Read
  the time from Effect's `Clock` in code a Flow plays.

## Playing them

`FakeWorld.make(fakes, { flows })` holds them: groups and
Flows by their keys, `{ assistant }`.

- **A person**, in DevTools: ▶ on one plays it over the app, and on a group all of it, one after
  another. Tap one to see its steps, and play from any. **New flow** puts one
  together from the steps there are.
- **Component states** are under **States**, beside Flows. ▶ shows them
  one after another, over and over. Pick any and it stays.
- **A test**, with one file for the app, on a phone and on a desktop in Chrome:

  ```ts
  import { join } from 'node:path';
  import { flowTests } from '@kestack/devtools-kabuki/fake-tests';
  import { world } from '../world.ts';

  flowTests(join(import.meta.dirname, '../../fake'), world);
  ```

  `fake/` is the page of the app on its Fakes, the one `dev:fake` opens. An app made
  for one size says so: `flowTests(folder, world, { sizes: ['desktop'] })`.

  Each group is a `describe`, so `vitest -t "Several chats"` plays one group, and
  a Flow's name plays that one.

- **An agent**, with DevTools' MCP tools. `flows_list` lists them, or what may
  come next in a story of its own. `flows_test` plays one, a group, a story,
  or all, and `flows_build` shows the changed ones to the user.
- **In code**, `Flow.play(stage, path, { speed, from, fromAct, onProgress, onTouch })`, on the Stage
  `Flow.stage(app, world)` makes of an app in a browser. `onTouch` is told what each of a person's acts
  seeks when it is out of sight, goes to, presses, types into and leaves. The Flow waits
  for what it gives back, so whoever shows the hands also sets their pace. It is told
  nothing at Instant. `onProgress` is waited for too, and the app's time goes on meanwhile. It gives a Report: each Step, when it began and ended, and the
  first failure, with the act and why.

## Where they live

```
actor-assistant/flows/
├── index.ts     its Flows, in groups: only lists of Steps
└── …            free-form: its places, its steps, and what goes in
```

- Flows live with the Actor they are about, and its `index.ts` exports one
  `Flow.group`. The root's `flows/index.ts` joins them, as a record that
  `FakeWorld.make` takes: `export const flows = { assistant }`.
- An Actor's `flows/` may import that Actor's `index.ts` and the Fakes. In
  `monoverse.json`:

  ```json
  {
    "folders": {
      "src/**/actor-*/flows": {
        "for": ["src/actor-connect-ui/flows"],
        "why": "The app's Flows hold every Actor's."
      }
    },
    "exceptions": [
      {
        "from": "src/**/actor-*/flows/places.ts",
        "to": "src/**/actor-*/index.ts",
        "why": "A place names the Actor it is read from."
      }
    ]
  }
  ```

- A small app keeps its Places and Steps in one `steps.ts`, as
  [Connect's Todos](../../../apps/connect/apps/todos/README.md) does.
- A bug that was found becomes a Flow.

## How they are grouped

Someone who has never seen the app should find a Flow by where they are in it:

```
Signed out
  Signs in with Google
  Trouble: the sign-in is closed, the service is down
Signed in
  No Computer yet
  Connect is opening
  Connect is open
```

- **Group by where the app is, and by what lasts**, such as being signed in. Two or
  three levels are enough.
- **The plain journey comes first**, and what goes wrong last, in a group named
  "Trouble" inside the place where it happens.
- **One Flow goes the whole way**, such as signing in from start to finish. The
  others open already there.
- **A Flow is for something a person would miss.** What another Flow passes through,
  or a Story already checks, gets none of its own.

## Inside fake

Why the code is as it is.

- **A Fake holds no state.** It is a description; each build of a FakeWorld's
  Layer makes the state anew. Building the Layer again starts a second world
  beside the first. `fakes` and `control` follow the newest one still open,
  then the one before it.
- **The app's work is run by the Flow, not by a timer.** Effect gives each
  fiber's next task to a Scheduler, which in a browser uses `setTimeout`, at
  least 4ms each time. A Stage gives the app a Queue instead, run at once until
  it is empty.
- **Settled** means the Queue is empty, and still empty after the page has had
  one turn, so promises already answered are read, and WebCrypto has answered.
  WebCrypto works beside the page, so without that time would run past the app's
  own limits while it hashes. It never waits for a sleep or for IndexedDB.
- **`Fake.control` takes the state's Schema only for its type.** TypeScript
  does not carry `state` from `Fake.make`'s argument into a call written inside
  it, so a control that named only its payload would see its state as `unknown`.
- **A Fake may use only the Fakes listed before it,** so the types count what
  is still needed in order.
