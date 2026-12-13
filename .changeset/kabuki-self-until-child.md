---
'@kestack/kabuki': patch
---

A Worker's and a Provide's `self` now hold what an Operation's does, and code outside the tree can reach a keyed Child by its key.

- `self.send` says what became of the Message, `Sent` (`handled`, `ignored`, `queued` or `refused`), in Workers and Provides as in Operations. Code that ignored the old `void` keeps working.
- `self.until(test)` waits until what the Instance holds passes `test`, narrowed as the test narrows it, in Workers and Provides as in Operations. Bound it with `Effect.timeout`, which runs on the Runtime's clock.
- `instance.child(slot, key)` on a live Instance is the Child of an `each` slot with that key, typed by the slot's Actor, or `undefined`. A server handler asks one keyed Instance an Operation with `runtime.root.child('chats', id)?.operations.prompt(args)`.
- `OperationSelf` is now the same type as `Self`.
