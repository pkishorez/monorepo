# Story

```
src/
  contract/         the native plugin's calls, and one download as it crosses the bridge
  service/          the Downloads service, over whichever half does the work
    browser/        the half a browser uses, loaded only there
      in-page.ts      the same calls as the native plugin: start, pause, resume, remove
      transfer.ts     one attempt at one file: ask, write, say how it ended
      records.ts      what is known of each download, in localStorage
      this-page.ts    the browser's own files, locks and network
ios/                Swift: a background URLSession, and its records and files
android/            Java: a job that runs one transfer for each download
```

`Downloads.layer` asks for the app's native half. With none, it loads
`browser/`, which answers the same calls, so everything above it is one code.

Each half keeps one record for each download, and the record says what is
wanted: `Downloading`, `Paused`, `Done` or `Failed`. Every call changes the
record first and the transfer after it. Work that ends late looks at its
record before it writes, so a transfer that was paused, removed or replaced
changes nothing. After a restart the records say what to carry on.
