# Changes and streams are Queues

**Status:** accepted

Amends [ADR 0056](0056-outside-code-talks-to-an-actor-through-its-operations.md).

An app that used no Stream still shipped Effect's `Stream`, `SubscriptionRef` and `PubSub`, about 8 KB gzipped: the core kept what an Instance holds in a `SubscriptionRef`, the Router followed it as a Stream, and an Operation could answer with one. Kabuki needs only to hand over one value after another, which a `Queue` does. So the core and the Router import none of the three, and a Queue is what Kabuki gives.

**`self.changes` and `runtime.changes` are an Effect of a Queue**, `Effect<Queue.Dequeue<Held>, never, Scope>` and the same of a `Snapshot`. It holds what there is now, then each change. `self`'s keeps every value for a slow reader, and `runtime`'s only the latest, as before. When the Scope closes, the Queue stops listening and is shut down.

```ts
run: (self) =>
  Effect.gen(function* () {
    const shelf = yield* Shelf;
    const changes = yield* self.changes;
    while (true) {
      const { model } = yield* Queue.take(changes);
      yield* shelf.write(model.todos);
    }
  }),
```

A caller who wants a Stream makes one, and only its app ships it:

```ts
Stream.unwrap(Effect.map(self.changes, Stream.fromQueue));
```

**An Operation that streams is the same on both sides.** The Build answers it with an Effect of a Queue, which may be `self.changes` itself, and `Stream.toQueue` makes one from a Stream. The asker gets `Effect<Queue.Dequeue<Value, Failure | Stopped | Cause.Done>, never, Scope>`: the shape `Stream.toQueue` gives, so `Stream.fromQueue` reads it, and every failure comes from the Queue, one to open it included.

What ADR 0056 promises of it stands. Each value and the failure are checked, and the Actor's Capabilities provided. The Operation runs in a fiber of the asker's Scope, with a Scope of its own, so what it holds is let go as soon as it ends, its Instance stops, or its asker's Scope closes, whichever is first. When its Instance or the Runtime stops, the Queue fails with `Stopped`, and a value not yet taken is dropped. The Queue holds nothing itself: the next value is read only once the last is taken, so a slow asker still slows the Actor's Queue, or leaves it to drop or slide as it was made to.

## Considered Options

- **A helper, such as `self.stream` or `Runtime.stream`**: rejected. It is one line of plain Effect, and a field on either would bring `Stream` back into every app.
- **A callback, `subscribe(listener)`**: rejected for an Instance's own work. A Worker would have to turn it into an Effect by hand, and a listener runs while a Message is still being played.
- **`until` that takes from `changes`**: rejected. A Queue wakes its reader a moment later, and by then the Instance may have stopped: an Operation that waits for its own Instance's last State would answer `Stopped`. It listens itself, and goes on at once, as before.
- **Handing the asker the Actor's own Queue**: rejected. Its values could not be checked, and it would not fail when the Instance stops.

## Consequences

- Breaking: `self.changes.pipe(Stream.…)`, `runtime.changes.pipe(Stream.…)`, a Stream as an Operation's answer, and one read by its asker no longer compile.
- Each ask of a streaming Operation starts when its Effect runs, not when a Stream is first pulled, and needs a Scope.
- A reader of `self.changes` wakes just after the Message that made the change, where a `SubscriptionRef` woke it while that Message was played. `until` still goes on at once.
- An asker is one value behind a Queue that slides: the value waiting for it was read before the latest.
- `/fake` and `/pwa` still use Streams. Neither is in an app that does not import it.
