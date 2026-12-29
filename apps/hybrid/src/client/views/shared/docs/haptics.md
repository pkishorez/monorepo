## What it is

Touch feedback, as eight named patterns. Five are taps: soft, tick, light,
medium and heavy. Three say how something went: success, attention and error. Every
platform plays the same table, so a success feels like a success on any
phone.

## Why it matters

- A button that taps back tells the person it worked without them looking.
- An outcome felt in the hand needs no reading: two pulses for success,
  three for an error, close enough together to feel as one.

## What it can do

- **Taps.** Light for a toggle, medium for a step done, heavy for
  something big.
- **Outcomes.** Success is a soft tap then a firm one. Error is three
  strong taps. The taps are 70ms apart on every platform.
- **Do nothing safely.** Where nothing can be felt, a pattern is simply
  not played, so a page never checks first.

## Limits

- A browser can set only how long a pulse lasts, never how strong, so an
  Android browser plays a stronger pulse as a longer one.
- The iPhone's browsers and every desktop have no way to vibrate.
- The person can turn system haptics off, and the app cannot tell.
