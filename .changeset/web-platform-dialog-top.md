---
'@kestack/web-platform': patch
---

A Dialog with a field stays put on a phone: `phone="top"` hangs it from the top of the screen, as tall as what it holds. While a field in it has focus it keeps to the part over the keyboard, with that field at its top, so the keyboard never covers or moves it, in a frame too. On touch no field has focus as it opens, so the whole box is seen first. `DialogBar` holds its title and main button in sight. A drawer is for what has nothing to type in.
