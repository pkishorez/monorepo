---
'@kestack/connect-cloud': patch
---

The App's rail is the Plugins you work in, then Computers, where you set them up. It opens on the first Plugin in use, and a Plugin no Computer runs offers to add it.

**Changed**

- The rail's Plugins come first, each lit while a Computer runs it and dimmed while none does; Computers, Settings and the Account sit at its foot.
- Home is now Computers, at `/computers`: the Computers alone in its panel and on its page, without the Plugins listed again. An Instance's Status Page is reached from its Computer's page only.
- `/` moves on at once to the first Plugin in use, or to Computers when none is.
- The Thumb Picker holds the rail's entries: each Plugin opens itself, and Computers holds each Computer.

**Added**

- A Plugin no Computer runs has a page of its own: what it is about, and each Computer to add it to in one press, as its `default` Instance. Added, it lights up and its own page opens.
