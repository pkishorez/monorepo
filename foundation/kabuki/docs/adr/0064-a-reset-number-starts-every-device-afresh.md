# A reset number starts every device afresh

**Status:** accepted

An app that opens from the device can be stuck there. When a page or a worker already on the device is broken, the page can't ask for its next version, and a deployed fix waits behind it for a command that never comes. The Kill Switch ends offline for good, and leaves what the app itself kept, which may be what broke it.

So a build carries a number, `pwa({ reset })`, 0 when not given. Raise it and deploy, and each device does this once:

1. The browser fetches `sw.js` by itself when the app is opened, whatever the page does.
2. The new worker finds that the number kept on the device is lower. It takes over at once, downloads nothing, and opens every tab again.
3. It answers each with the reset page, which clears the databases, files, settings, saved versions and workers of the site, keeps the new number, and opens the app as on a first visit.

What is on the device is a copy, so losing it is better than an app that never opens. Cookies stay, and with them a sign-in kept in one.

## Why

- **Only the new worker is trusted.** It is what the browser fetches when all else on the device is broken. It carries the reset page inside it, so no file, header or address of the site is needed, and any static host will do.
- **The number is kept beside the caches, by the page that cleared them.** A device with no number that has run an earlier version counts as behind. One that never ran any is new, and keeps the number at its first install.
- **It can't go round in circles.** The app opens again only once the number is kept. When it can't be, the page says so and stops.
- **One tab clears.** The others wait for it on a Web Lock, find the number kept, and open.
- **It never waits for good.** Each thing it clears has five seconds, as a browser in this state may never answer.

## Considered Options

- **`Clear-Site-Data` on a reset page of the site**: rejected. It needs a host that sends headers, and an address the old worker lets through.
- **Raising it with every deploy**: rejected. It would cost each visitor their offline copy every time.
- **A page that notices it is stuck**: not in its place. It can't run where the page is what broke.

## Consequences

- With the number at 0 the worker reads nothing more than before.
- Once raised, the number never goes back down. Lowering it does nothing on a device that has the higher one.
- A device is reached when it next opens the app with a network.
