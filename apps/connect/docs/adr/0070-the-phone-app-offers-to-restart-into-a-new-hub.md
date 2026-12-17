# The phone app offers to restart into a new Hub

The phone app downloads a newer Hub while it is open, and moved into it only
once the app was out of sight ([ADR 0061](./0061-the-phone-app-installs-the-hub-and-every-plugin-page.md)).
Someone looking at the app could not tell a newer one was there, and had to
leave and come back to see it.

**A toast says so, with Restart.** Restart reloads the Hub in place, without
closing the app. Closing the toast changes nothing: the Hub still moves by
itself the next time the app is in the background.

**A browser is as it was.** Its page reloads by itself (ADR 0048).

## Considered Options

- **Reload at once, as a browser does**: rejected. On a phone it would take
  the screen away from under a thumb, and from an app that is playing or
  being typed in.
