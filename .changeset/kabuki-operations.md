---
'@kestack/kabuki': patch
'@kestack/devtools-kabuki': patch
'@kestack/devtools': patch
---

A Query is an Operation: outside code's one door to an Actor, a request and its response.

**Added**

- An Operation may `send` its Instance Messages, learning what became of each, `handled`, `ignored`, `queued` or `refused`, and wait `until` what the Instance holds passes a test. The History keeps each Message as Sent `{ kind: 'operation', instance, name }`; the answer is never kept.
- An Operation answers with a `stream` of values, as a Stream, instead of one `result`.
- An Operation names its failure with `error`: its Build may fail only with it, and a failure is checked against it.
- The DevTools Blueprint lists each Operation with whether it streams and its error, and the Inspector says when an Operation Sent a Message.

**Breaking**

- `queries` is `operations`, in `Actor.define`, `Page.define`, the Build, the Blueprint and the live Instance: `instance.operations.name(args)`.
- `Stopped` names the `operation` asked, not the `query`.
- Operations are answered at the top of `build` alone: one in a State's block does not compile, and throws when the Actor is built. The live Instance has every Operation in every State, and the Blueprint lists them at its top.
- The types `QuerySelf`, `QueryAs`, `QueriesIn`, `QueryDefinition`, `QuerySchemas` and `DeclaredQueries` are `OperationSelf`, `OperationAs`, `OperationsIn`, `OperationDefinition`, `OperationSchemas` and `DeclaredOperations`. `QueriesByState` is gone: `OperationsIn<A>` takes no State, and `OperationsAsked` is what an Actor answers.
