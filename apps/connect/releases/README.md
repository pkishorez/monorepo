# @kestack/connect-releases

Reads built Connect and App releases, checks contract compatibility, and publishes them to Cloudflare R2

## Big picture

Every stage (`local`, `pr<N>`, `staging`, `prod`) has its own R2 bucket holding
`releases.json` (the catalog index for that bucket), `connect/<version>/<sha256>/connect-server.mjs`,
and `apps/<id>/<version>/{app.json,server.mjs,ui.mjs}`.

```text
src/
├── bucket/      R2 key layout, ReleaseList schema, readReleases, publishFiles, memoryBucket
└── publish/     reads built dist/, checks compatibility, numbers preview builds, publishes
```

- **Production (`stage === 'prod'`)** uses the exact `package.json` version bumped by Changesets. Existing versions are never overwritten: an identical build is skipped, a version whose bytes changed is skipped with a warning, and a lower version or incompatible `needs` is refused.
- **Preview stages (`local`, `pr<N>`, `staging`)** auto-append `.1`, `.2`, … in memory whenever the built files change, so no version is ever overwritten in any bucket and Git is never touched.
- Files are uploaded before `releases.json` is written, so a partial upload is never visible.
