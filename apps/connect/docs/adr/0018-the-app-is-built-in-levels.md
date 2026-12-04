# The App is built in levels: Device, Account, Plugins, with Computers beside

The App is the Device it is open on, holding the Account signed in there,
holding that Account's Plugins, the screens the User comes for. Computers
sit beside the Plugins, for setting up and checking on: the list, one
Computer with its Plugins turned on or off, and a Plugin's Status Page on
it. Each level loads its data once and hands it down: the Device's root
page asks Connect Cloud for the Account's Computers every few seconds and
shares them with every page, and switching accounts starts that again from
nothing, so no page follows the account on its own.

A Plugin UI is handed every Computer its Plugin is enabled on and decides
what to do with more than one. todos keeps one list on each Computer, so
it asks the User to pick one; a Plugin that spreads work over Computers
shows them all. The Plugin Contract no longer says `one` or `several`, and
there is no Computer Filter in the App.

## Considered Options

- **Computers first** (pick a Computer, then its Plugins): rejected. Most
  Users have one Computer, and would pick it before every action.
- **A Computer Filter in the App** (All, or one): rejected. Only a Plugin
  knows whether more than one Computer means anything to it; the App would
  ask a question most Plugins don't need answered.
