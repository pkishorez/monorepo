# Phone stream: progress

Working file for the Phone stream. Deleted at the very end.

## Plan (in order)

1. protocol: `forward/phone.ts` (the frame ↔ Hub line), `forward/link.ts` (signed file links), tests
2. cloud door: `POST /connect/link` (own origin, signed in) and `GET|HEAD /connect/file/<token>`, tests
3. takes links: `Plugin.define({ takes: ['links'] })` → package → report → Cloud record v11 → Hub listing
4. kit: `Files.at(c)` keep / kept / get / drop (web: OPFS; app: ask the Hub, then move into OPFS from a Worker), `Phone` (feel, notify, links), fakes
5. Hub: `Phone` service (real/fake) answering the line; haptics; notifications; "Open in…" sheet
6. plugins/share-target; iOS share extension; Android SEND intent; AppDelegate; app deps
7. Video `services/offline` onto the kit; Bookmarks takes links
8. ADR 0052, CONTEXT.md, READMEs, changesets
9. Device checks

## Decisions

- Kit keeps a file in the Computer's folder as `<stem>.<ext>` + `<stem>.json` (`{key,title,size,file}`),
  so Video's old `<stem>.mp4`/`<stem>.json` become kit records by adding `file` to the JSON (no copy).
- Signed link: HMAC under the Computer Key, as asked. The CLI rotates that key every hour, so a link
  stops working at the next rotation, not after a day. Reported to the coordinator.

## Done

- 1 protocol `forward/phone.ts`, `forward/link.ts` (360e1013e)
- 2 cloud door: `POST /connect/link`, `GET|HEAD /connect/file/<token>`, tests in `worker/tests/link.test.ts` (17ef0f04c)
- 3 `takesLinks` through define → plugin.json → Report → Cloud v11 → Hub Connection v10 (11c20e299)
- 4 kit: `Files.at(c).keep/kept/get/drop` (`store/tree/kept/`), `Phone` (`ui/phone/`), fakes in `Plugin.layer` (ba6dad8c7)

## Next

- 6a `plugins/share-target` (web: Unavailable; iOS: App Group read; Android: intent)
- 5 Hub `services/phone` (real/fake), worker in actor-plugin-tab answering the line, haptics, notifications, "Open in…" sheet
- kit shell components: haptics (switcher, about) via `phoneOver(lineHere())`
