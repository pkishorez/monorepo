## What it is

Touch feedback: a small tap, thud or buzz the person feels in their hand.
Phones have a motor built for this, the Taptic Engine on an iPhone and the
vibrator on Android. The app asks for a kind of feedback and the system
plays it.

## Why it matters

- A tap you feel confirms a press without looking, as a real button does.
- Success, warning and error each have their own feel, so an outcome is
  noticed even when the screen isn't.
- It makes a web app feel native: lists that tick as they scroll, a switch
  that clicks into place.

## What it can do

- **Impact**: a light, medium or heavy tap, for something landing or
  snapping into place.
- **Notification**: success, warning or error, each a pattern of its own.
- **Selection**: the tick of a picker moving from one value to the next.
- **Buzz**: in Android's browsers only, a plain vibration of a set length.

## Limits

- Browsers on iPhone and every desktop browser can't vibrate at all.
- A browser's buzz is all one feel: no light or heavy, only longer or
  shorter.
- The desktop app has none. Macs with a Force Touch trackpad could, through
  native code the shell doesn't have yet.
- The person can turn haptics off in system settings, and the app can't
  tell.
