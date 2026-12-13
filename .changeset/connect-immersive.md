---
'@kestack/connect-cloud': patch
'@kestack/connect-protocol': patch
'@kestack/connect-plugin-library': patch
---

On a phone the Hub's tab bar floats over an App, so the App's frame never changes size: when an App goes immersive the bar only slides away, and slides back over it after. The Hub tells the page the room the bar takes in `insets`, and the screen's own edges in `screen`, which an immersive view keeps to. An open bookmark in Library is immersive.
