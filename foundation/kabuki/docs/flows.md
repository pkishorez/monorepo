# Flows

A **Flow** is what a person does with the app, from opening it to where the
story ends, played in full on its Fakes: "Asks for a plan, leaves while Claude
writes, and comes back to it."

One Flow has two uses:

- **Instant**, it is a test. Nothing waits in real time, and everything but the
  Fakes is real.
- **At a speed**, from 0.5 to 3, a person watches it: each word is typed, and
  what takes ten seconds takes ten seconds at 1.

Flows replace [Scenes and Moves](scenes.md). An app that still has those keeps
them until it moves over; new ones are Flows.

| Word        | What it is                                                                        |
| ----------- | --------------------------------------------------------------------------------- |
| **Place**   | Where the app is, read from one Actor: "the chats", "the chat “Plan my week”"     |
| **Opening** | One way the app is opened, and the Place it is then in                            |
| **Step**    | One whole interaction: it starts in a Place, does a few acts, and ends in a Place |
| **Act**     | One thing a Step does: a tap, words typed, a wait, or what the outside does       |
| **Path**    | An opening and the Steps after it. It never changes: `next` gives a longer one    |
| **Flow**    | A name and a Path                                                                 |
| **Group**   | Flows that belong together, and groups of them                                    |

## Writing one

```ts
import { Act, Flow, Locator } from '@kestack/kabuki/fake';

const { label, role, text } = Locator;

const chats = Flow.place(
  Assistant,
  'the chats',
  (self) => self.props.chatId === null,
);
const chat = (title: string) =>
  Flow.place(
    Assistant,
    `the chat “${title}”` as const,
    (self) => titleOf(self) === title,
  );

const starts = (prompt: string, seconds: number) =>
  chats.step(`Asks “${prompt}”: Claude writes for ${seconds} s`, {
    do: [
      codingAgents.do.Answer({
        parts: [{ says: 'Here is your week.', seconds }],
      }),
      Act.type(label('Ask the Assistant'), prompt),
      Act.click(role('button', { name: 'Start a chat' })),
    ],
    to: chat(prompt),
    see: [label('Reply')],
    gives: [`the chat “${prompt}”`],
  });

const leaves = (title: string, after: number) =>
  chat(title).step(`Leaves after ${after} s`, {
    do: [Act.wait(after), address.do.PressBack()],
    to: chats,
    see: [text(title)],
  });

const nothingYet = Flow.opens('Opens the Assistant, with nothing asked yet', {
  at: chats,
  see: [text('What can I do for you?')],
});

export const flows = Flow.group('Assistant', 'Asking an agent for something.', {
  leaves: Flow.make(
    'Leaves while it writes',
    nothingYet.next(starts('Plan my week', 10)).next(leaves('Plan my week', 2)),
  ),
});
```

- **A Step is a function when it takes something**: what is asked, how long it
  takes, whom it is about. Steps are shared by many Flows, and so is a Path: a
  common beginning is a value.
- **Two things at once is one Step ending before what it began does.** Claude
  writes for 10 seconds, and the next Step leaves after 2.
- **`do`** is what happens, in order. **`see`** is what must then be on the
  screen. **`check`** reads the world, and is only for what no screen shows.
- **`url`** opens a routed app somewhere. An opening's `do` holds only Fakes'
  controls, run before the app starts.
- A Step's name says all that tells it from the others of its Place. Two
  different ones with one name throw, and so do two openings.
- Its id is the Place and its name, `the-chats-assistant/opens-dinner`. A Flow's
  is its groups' keys and its own, `assistant/talking/first-chat`.

### Acts

| Act                             | What it does                                                    |
| ------------------------------- | --------------------------------------------------------------- |
| `Act.click(locator)`            | Taps it                                                         |
| `Act.hold(locator)`             | A long press, or a right-click                                  |
| `Act.type(locator, text)`       | Types it in place of what the field held                        |
| `Act.waitFor(seen, { within })` | Waits until it is seen, 30 seconds of the world's clock at most |
| `Act.wait(seconds)`             | Stays that long                                                 |
| `fake.do.Control(payload)`      | What the outside does                                           |
| `Act.on(machine, control)`      | The same, on one [Machine](../CONTEXT.md)'s Fake                |

A Locator finds what a person finds. How is in
[scenes.md](scenes.md#on-the-screen).

## A Flow can't be wrong

Nobody can go back to the list and then type in the chat. Four things see to
it:

1. **The types.** `next` takes only a Step that starts in the Place where the
   Path is.
2. **Facts.** A Step says what it `needs`, what must not be there, `unless`, and
   what it `gives` and `ends`, each a short phrase: `an answer in “Plan my
   week”`. A Step that does not fit throws as the Flow is made, and is never
   offered to someone picking.
3. **The app.** After each Step the app must be in the Place it says, with
   `see` on the screen. An act waits until what it needs is there and can be
   used.
4. **The tests** play every Flow.

## Time

A world has one clock. The app, its servers, its Fakes and the one playing all
sleep on it.

- **A Fake may take its time**, with `Effect.sleep`. How long is said by the
  Step that asks for it, never by the Fake.
- **Instant, time stands still** but while a Step waits. It then goes on a
  little at a time, after the app and the page had their turn, so what happens
  comes in the same order at every speed.
- What is not on the clock is real: IndexedDB, animations, `Date.now()`. Read
  the time from Effect's `Clock` in code a Flow plays.

## Playing them

`FakeWorld.make(fakes, { flows })` holds them: groups and
Flows by their keys, `{ assistant }`.

- **A person**, in DevTools: pick how the app starts, then what happens next,
  again and again, and **Play**. Ready Flows open with one tap. **Check all**
  plays a group, or everything, at Instant.
- **A test**, with one file for the app, on a phone and on a desktop in Chrome:

  ```ts
  flowTests(join(import.meta.dirname, '../../fake'), world);
  ```

  Each group is a `describe`, so `vitest -t "Several chats"` plays one group, and
  a Flow's name plays that one.

- **An agent**, with DevTools' MCP tools. `kabuki_flows` lists them, or what may
  come next in a story of its own. `kabuki_play_flow` plays one, a group, a story,
  or all.
- **In code**, `Flow.play(stage, path, { speed, onProgress })` on the Stage of
  `Scene.stage`. It gives a Report: each Step, when it began and ended, and the
  first failure, with the act and why.

## Where they live

```
actor-assistant/flows/
├── index.ts     its Flows, in groups
└── …            free-form: its places, its steps by what they are about
```

- Flows live with the Actor they are about. The root's `flows/index.ts` joins
  them.
- An Actor's `flows/` may import that Actor's `index.ts` and the Fakes.
- A bug that was found becomes a Flow.
