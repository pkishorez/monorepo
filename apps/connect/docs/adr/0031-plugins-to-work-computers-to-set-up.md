# Plugins to work in, Computers to set up

The rail is the Plugins the User works in, then Computers, where they set
things up, then Settings and the Account. This replaces Home, which listed
every Computer with its Instances in its panel and every Plugin again on
its page, so a Plugin picked under a Computer opened that Instance's Status
Page rather than the Plugin.

- A Plugin is lit while any Computer runs it and dimmed while none does. A
  dimmed Plugin's page is the App's own, not the Plugin's: what the Plugin
  is about and each Computer to add it to, in one press, as its `default`
  Instance run as a process. Added, the Plugin's own page takes its place.
- Picking a Plugin opens its first entry, as its own list orders it: the
  first Instance of todos, the newest chat of bot, the first video, the
  first Session of code. The Plugin's root page asks it of the list, which
  replaces the route, so Back never comes back to an empty root. Only the
  root asks: code's Project and settings pages stay where they are.
- `/` is a place of its own that moves on at once, in place, to the first
  Plugin in use in the rail's order, or to Computers when none is. It waits
  only while the Computers load, and goes to Computers offline with nothing
  saved.
- An Instance's Status Page is reached only from its Computer's page. The
  Computers panel lists the Computers alone, and the Thumb Picker holds the
  rail's entries: Plugins open themselves, Computers hold each Computer.

## Considered Options

- **Opening the Plugin used last**: rejected for now. It needs a setting
  the Device keeps; the first Plugin in use needs nothing new.
- **Hiding unused Plugins behind a "+"**: rejected. A dimmed Plugin shows
  what exists and adds it in one press.
- **A link per Plugin Instance from the App** (the Thumb Picker's Plugin
  children, the Computers panel's rows): rejected. Only the Plugin knows
  its own pages; the App names no Plugin route but its root
  ([ADR 0027](./0027-a-plugin-ui-is-pages-under-its-name.md)).
