# Deprecated

Code that is no longer built, tested or published, kept to read while its
replacement is written. Nothing here is in the pnpm workspace, and nothing
may import it.

## Plugins

`plugins/` holds every Shell Plugin as it was before the rework for
Connect V2. Each comes back one at a time: its API is agreed first, then
it is rebuilt in `platform/plugins/` and Hybrid shows it again. npm keeps
the last version each one published.

| Folder                 | Was                                   | Plan                                                |
| ---------------------- | ------------------------------------- | --------------------------------------------------- |
| `auth-session`         | `@kestack/plugin-auth-session`        | becomes the built-in Accounts                       |
| `background-download`  | `@kestack/plugin-background-download` | reviewed                                            |
| `background-sync`      | `@kestack/plugin-background-sync`     | reviewed                                            |
| `haptics`              | `@kestack/plugin-haptics`             | kept, made smaller                                  |
| `live-status`          | `@kestack/plugin-live-status`         | kept                                                |
| `local-pages`          | `@kestack/plugin-local-pages`         | dropped; its download code may serve mobile Updates |
| `location`             | `@kestack/plugin-location`            | kept, made smaller                                  |
| `notifications`        | `@kestack/plugin-notifications`       | kept, made smaller                                  |
| `share`                | `@kestack/plugin-share`               | kept, made smaller                                  |
| `share-target`         | `@kestack/plugin-share-target`        | dropped                                             |
| `hybrid-desk-island`   | `@hybrid/desk-island`                 | dropped; `live-status` covers it                    |
| `hybrid-live-activity` | `@hybrid/live-activity`               | dropped; `live-status` covers it                    |
| `hybrid-live-update`   | `@hybrid/live-update`                 | dropped; `live-status` covers it                    |

Hybrid's iOS project still points its two widget extensions here, so it
builds until the native apps are reworked.
