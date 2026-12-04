---
'@kestack/connect-registry': patch
---

`@kestack/connect-registry` is new: where Connect Plugin Packages are listed and fetched, one Registry API served by Connect Cloud's registry and by each Computer's own.

**Minor**

- `@kestack/connect-registry` is the Registry API, a stream of Listings at `/registry/rpc`, the path of each file at `/registry/packages/<hash>/<file>`, and `RegistryClient`, which lists a registry and fetches a Package's files, checking each against its sha256.
- A Package may ship `icon.svg`, served as `image/svg+xml` under the same `sandbox` Content Security Policy as a page, so an icon runs no script.
- `./folder` is a Computer registry over a folder, rescanned every three seconds, with a shared cache of Packages an Instance is started from; it refuses a name an official Plugin has.
- `./bucket` is the Cloud registry over a bucket, an R2 binding through `fromR2`: it publishes a Package, writes the `index.json` of every Listing, and prunes every Package but those it is told to keep.
