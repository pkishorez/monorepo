---
'@kestack/web-platform': patch
---

`@kestack/web-platform/pwa` exports `pwaVersion()`, the build a page or its Worker serves, so an app can tell whether a deploy changed it.

A build that activates while a newer one is still downloading no longer deletes the newer one's saved files. The newer build then opened with nothing saved, so it did not work offline.
