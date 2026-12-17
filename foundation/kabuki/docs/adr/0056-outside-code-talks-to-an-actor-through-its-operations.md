# Outside code talks to an Actor through its Operations

**Status:** accepted

Amended by [ADR 0060](0060-changes-and-streams-are-queues.md): an Operation that streams is answered with a Queue of its values, in an Effect, and gives its asker one, never a Stream.

Amends [ADR 0043](0043-a-query-answers-from-outside-without-changing-the-tree.md) and [ADR 0046](0046-outside-code-tells-asks-and-waits.md). On a server an app is reached, not drawn: Code's engine and every Connect plugin is one Kabuki Actor, and a long-running process talks to it from outside. A Query could only read: work that ended in a change took three doors, a Query to ask, `send` to tell and `until` to wait, and the caller had to know which Message to Send and which data to wait on, the Actor's insides. So a Query becomes an **Operation**: a request and its response, one door, the Actor's contract with the world outside it. Its name also frees "Query" for `@kestack/kabuki/query` ([ADR 0054](0054-the-query-cache-queries-and-mutations.md)).

**The Shape declares it.** Its args, none if it takes nothing; its answer, one `result`, or a `stream` of values; and, if named, its `error`, each a Schema:

```ts
operations: {
  count: { result: Schema.Number },
  rename: { args: { title: Schema.String }, result: Title, error: Refused },
  follow: { args: { from: Schema.Number }, stream: Event },
},
```

**The Build answers it**, at its top and never in a State's block, with an Effect, or a Stream for one declared with `stream`. Its `self` is a Worker's, with two differences: `send` says what became of the Message, `handled`, `ignored`, `queued` or `refused`, and `until(test)` waits for what the Instance holds to pass a test, read now and after every change:

```ts
rename: (self, { title }) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'Rename', title });
    const done = yield* self.until(({ state }) => state._tag !== 'Saving');
    if (done.state._tag === 'Failed') return yield* new Refused(done.state);
    return done.model.title;
  }),
```

**Outside code asks it through a live Instance**, `instance.operations.rename({ title })`, and gets an Effect, or a Stream for one that streams, failing with its own failure or `Stopped`, and needing nothing: the Instance gives its Capabilities. Its args are checked as it is asked, and its answer, each value of its stream and its failure before they reach the asker.

The rules keep what Kabuki promises:

- **Only an Update changes the Model.** An Operation changes an Instance only by Sending it a Message, which the History keeps, Sent `{ kind: 'operation', instance, name }`, so the Inspector shows which Operation Sent it.
- **Its answer is never in the History.** It goes to the asker alone, so Replay and Seek play exactly what they did.
- **It is the Instance's, in every State.** An Operation is written at the top of the Build alone: a contract that changed with the State would make every asker check the State first, and an Operation that Sends the Message which leaves a State would end itself. One that only makes sense in some States says so itself, failing with its own `error` or answering from what `send` says became of its Message, `ignored` in a State with no rule for it.
- **It ends with its Instance.** An Instance that stops, a Runtime that stops and an app that starts over cancel every Operation it is answering, and the asker learns it was `Stopped`. What it Sent stays Sent: those were facts.
- **It changes the world through a Message.** Reading a Service is the Operation's own; an act the Model should know of is a Message whose Command does it, as an Update asks for any.

## Considered Options

- **Keeping Queries read-only beside a new door that acts**: rejected. Two doors where one says it all, and the read-only one is an Operation that Sends nothing.
- **A Message with a reply**: rejected again, as in ADR 0043. An Operation is not a Message: no reply channel is ever in an entry, and only what it Sends is kept.
- **Operations written in a State's block**, askable only in it, as a Query could be: rejected. The contract would change with the State, the live Instance's type would need narrowing before every ask, and an Operation that moved its Instance out of the State would either cancel itself or outlive the block it was written in. The Build refuses one, and so do its types.
- **A read-only marker**, for a tool that may ask freely: left out. No tool needs it yet, and nothing could check it.
- **Correlating answers in Kabuki**, an id the Runtime stamps on what an Operation Sends: left out. Two askers of one Operation at once tell their answers apart by an id in the Message, which the Model keeps.

## Consequences

- `queries` is `operations` in the Shape, the Build, the Blueprint and the live Instance, and `Stopped` names its `operation`. A saved History from before this change still loads: a Source of kind `operation` is new, and none is gone.
- An Operation runs in its asker's fiber: an asker that stops waiting interrupts it.
- The Blueprint lists Operations at its top; a State's level lists none.
- An Operation that waits `until` a change no Message brings waits until its asker gives up or the Instance stops: it has no timeout of its own.
- The DevTools Blueprint lists Operations, each with its args, its answer and whether it streams, and its error when named.
