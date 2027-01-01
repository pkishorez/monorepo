# Labels say own apps and third party

"Someone else's app" had three names: `Authz.shared` on a call, `thirdParties` on the Guard and `sharedApis` on the Auth Worker. Nothing said they were one idea. `Authz.required` read as "a login is required", while it means that only your own websites and apps may call.

So one word is used everywhere:

| Before                     | Now                            |
| -------------------------- | ------------------------------ |
| `Authz.required`           | `Authz.ownApps`                |
| `Authz.shared(permission)` | `Authz.thirdParty(permission)` |
| `sharedApis`               | `thirdPartyApis`               |

`thirdParties` on the Guard keeps its name. What each does is as [ADR 0033](./0033-every-call-is-labelled-and-every-caller-listed.md) says. Nothing that is sent or stored changes: not the permissions' names, the tokens, the database, nor the API's page with its `kestack_permissions`.

## Considered Options

- **Keep the old names beside the new**: rejected. Two names for one label is the confusion this takes away, and `shared` and `sharedApis` were never published.
