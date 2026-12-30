# A button, a card, and Moves

**Status:** accepted

Replaces what [ADR 0006](./0006-an-overlay-with-the-inspector.md) says of how
the Overlay opens, of its Scenes tab, and of the Inspector ending when it
closes. The rest of it stands.

DevTools was opened by a three-finger swipe nobody could find, covered the
whole phone, and listed every Scene and every control. A person who wanted to
see one animation had to know which of a hundred rows to press, could not see
the app while pressing it, and saw only where it ended, since a Scene goes
there at once.

Two questions were mixed in one list. "Does this place look right?" is a
Scene: be there at once. "What happens next, and does it feel right?" is a
Move: something that can happen now, watched as a person would see it.

- **One floating button opens and closes DevTools**, on a phone and a
  desktop. It is dragged anywhere, and stays there. While a Move plays, a
  ring around it fills.
- **Nothing moves as it opens or closes.** The Inspector is kept, hidden and
  inert, so it comes back exactly as it was left. It never opens by itself,
  but for coming back when what it stepped aside for failed.
- **Over an app on fakes it is a card beside the button**: a button for each
  Move possible now, how fast they go, and **Go to**, a menu of the Scenes. It
  steps aside on a phone once one is tapped.
- **The whole Inspector is asked for, and left, with a button.** Its size
  never follows from the tab shown.
- **One tab, Play, has both.** Moves come first, and Scenes are a tree under
  them, by Actor, with **Play all**. Fakes, with their controls, is the tab
  beside it.
- **The app says what can happen now, in one function for each Actor.** It
  gets the Actor and the fakes as they are, and gives Moves. DevTools keeps no
  model of what leads to what: it asks again when the app changes.
- **Speed multiplies the gaps between steps, and nothing else.** None makes a
  Move a test; slow lets one be studied.

## Consequences

- The button is dragged with pointer events of its own. `@kestack/use-gesture`
  never makes a gesture from a mouse, and a `GestureZone` over the app would
  take the app's touches.
- The Inspector's calls run while DevTools is hidden. DevTools is not in a
  production build, so no visitor pays for it.
- A Move clicks the app's own buttons, so the Overlay marks itself with
  `data-outside-app`, and a step never finds a button of DevTools.
- An app with no Moves says so in the card, and is driven from Fakes.
- A Move plays only from where the app is. To see one from elsewhere, go to
  a Scene first.
