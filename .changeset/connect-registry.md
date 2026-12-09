---
'@kestack/connect-registry': patch
---

`@kestack/connect-registry` is new. It is where Connect Plugin Packages are listed and fetched. Connect Cloud's registry and each Computer's own registry serve the same Registry API.

**Minor**

- The Registry API is a stream of Listings at `/registry/rpc`. Each file is at `/registry/packages/<hash>/<file>`.
- A Listing carries its Package's title, what it uses and its files. A Listing written before has none of them.
- `RegistryClient` lists a registry and fetches a Package's files. It checks each file against its sha256.
- A Package may ship `icon.svg`. It is served as `image/svg+xml` under the same `sandbox` Content Security Policy as a page, so an icon cannot run scripts.
- `./folder` is a Computer registry over a folder. It rescans the folder every three seconds.
- `./folder` keeps a shared cache of the Packages that Instances start from.
- `./folder` refuses a name that an official Plugin already has.
- `./bucket` is the Cloud registry over a bucket, using an R2 binding through `fromR2`.
- `./bucket` publishes a Package and writes the `index.json` of every Listing.
- `./bucket` removes every Package except the ones it is told to keep.
