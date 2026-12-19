# A Device may read its own Sign-in

`client/device` also gives `DeviceSignIn`: the Active Account's Sign-in, with its token, now and each time it changes. `Accounts` still never carries a token.

Connect's Launcher needs both. Its terminal command signs in while its background program, another process on the same Sign-in Store, waits to hear of it. And the background program starts Connect, which signs its own calls, so it must be handed the token. Before this, the Launcher read the Sign-in Store's table itself.

The token is `Redacted`, and `id` names the Sign-in without it, so that is what a program keeps or shows. The rule stands that a Device token never reaches code the Device did not ship: hand it only to a program of the Device's own.

A change is found by reading the Store every 2 seconds, as two processes share nothing else. It asks the Auth Worker nothing.

## Considered Options

- **Telling the background program over RPC**: rejected. The Sign-in Store already holds the truth, and a program that is off would miss it.
- **A token on `Accounts`**: rejected. Browser code has `Accounts` too, and never holds a token ([ADR 0019](0019-browser-callers-are-same-site-and-never-hold-tokens.md)).
