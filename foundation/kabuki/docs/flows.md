# Flows

A **Flow** is what a person does with the app, from opening it to where the
story ends, played in full on its Fakes: "Asks for a plan, leaves while Claude
writes, and comes back to it."

One Flow has two uses:

- **Instant**, it is a test. Nothing waits in real time, and everything but the
  Fakes is real.
- **At a speed**, from 0.5 to 3, a person watches it: each word is typed,
  and there is a short rest before each Step, so each can be followed. How the app
  opens is shown for two seconds before the first.

Flows replace [Scenes and Moves](scenes.md). An app that still has those keeps
them until it moves over; new ones are Flows.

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
- **`url`** opens a routed app somewhere. An opening's `do` holds only Fakes'
  controls, run before the app starts.
- A Step's name says all that tells it from the others of its Place. Two
  different ones with one name throw, and so do two openings.
- Its id is the Place and its name, `the-chats-assistant/opens-dinner`. A Flow's
  is its groups' keys and its own, `assistant/talking/first-chat`.

### Acts

| Act                        | What it does                                                    |
| -------------------------- | --------------------------------------------------------------- |
| `Act.click(locator)`       | Taps it                                                         |
| `Act.hold(locator)`        | A long press, or a right-click                                  |
| `Act.type(locator, text)`  | Types it in place of what the field held                        |
| `Act.waitFor(seen)`        | Waits until it is seen, 30 seconds of the world's clock at most |
| `fake.do.Control(payload)` | What the outside does                                           |
| `Act.on(machine, control)` | The same, on one [Machine](../CONTEXT.md)'s Fake                |

A Locator finds what a person finds. How is in
[scenes.md](scenes.md#on-the-screen).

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

## Time

A world has one clock. The app, its servers, its Fakes and the one playing all
sleep on it.

- **A Flow holds no delay.** It says what happens, and waits for what it sees. To
  look longer, play it slower.
- **The pace is set once, for each small thing**, so that it can be seen: the one
  playing sets how words are typed and the rest before a Step, and a Fake how
  its words stream and how long its work takes, with `Effect.sleep`. No single wait
  is longer than 2 seconds.
- **Instant, time stands still** but while a Step waits. It then goes on a
  little at a time, after the app and the page had their turn, so what happens
  comes in the same order at every speed.
- What is not on the clock is real: IndexedDB, animations, `Date.now()`. Read
  the time from Effect's `Clock` in code a Flow plays.

## Playing them

`FakeWorld.make(fakes, { flows })` holds them: groups and
Flows by their keys, `{ assistant }`.

- **A person**, in DevTools: open one to see its steps, and **Play** it. **Add
  step** and **New flow** put one together from the steps there are. **Run all**,
  or ▶ on a group, plays them at Instant.
- **A test**, with one file for the app, on a phone and on a desktop in Chrome:

  ```ts
  import { join } from 'node:path';
  import { flowTests } from '@kestack/devtools-kabuki/fake-tests';
  import { world } from '../world.ts';

  flowTests(join(import.meta.dirname, '../../fake'), world);
  ```

  `fake/` is the page of the app on its Fakes, the one `dev:fake` opens.

  Each group is a `describe`, so `vitest -t "Several chats"` plays one group, and
  a Flow's name plays that one.

- **An agent**, with DevTools' MCP tools. `kabuki_flows` lists them, or what may
  come next in a story of its own. `kabuki_play_flow` plays one, a group, a story,
  or all.
- **In code**, `Flow.play(stage, path, { speed, from, onProgress })` on the Stage of
  `Scene.stage`. It gives a Report: each Step, when it began and ended, and the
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
