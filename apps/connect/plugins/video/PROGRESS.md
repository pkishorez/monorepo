# Video trimming: progress

Working file for the Video stream. Deleted at the end.

## Decisions

- Data: `VideoRecord` evolves to `v2` with `edit` (the trim: choice, state,
  step, progress, error, file, size, length, cuts, missing) and `language`.
  Transcript and summary are Files JSON beside the video
  (`videos/<id>/words.json`, `videos/<id>/trim.json`), never in the row
  that streams to every UI. New `Video` output fields are optional, so a
  new UI reads an old Computer.
- Actions, additive: `trim_video`, `cancel_trim`, `video_transcript`,
  `video_summary`; `save_video` takes an optional `trim`.
- One trimmed file per video at a time (`videos/<id>/trimmed.mp4`); the
  original stays; a new trim replaces the old one once it is ready.
- Kit: Files gets an optional `onDisk(path)` (the absolute path on this
  Computer), since ffmpeg and sherpa need real paths. Disk Files has it,
  memory Files does not.
- Speech model and sherpa runtime live in Files at `speech/` (the Plugin's
  own folder), fetched on first trim, checksummed, resumable.
- Server services (contract + real + fake): `Workshop` (ffmpeg: audio,
  render, probe), `Ears` (speech: install, load, hear), `Judge` (Claude
  Code's own CLI, `claude -p` with no tools, no settings and no saved
  session, in an empty temp folder: lighter than bundling ai-toolkit). Pure cut planning in `server/edit/`.
- Model files are pinned by size and hash (sha256 from Hugging Face's
  LFS ids, git blob sha1 for tokens.txt); the runtime by npm's sha512.
  No GitHub tarball fallback: one pinned source, checked.
- Natural cuts: noise floor from the 10th percentile of 10 ms frame
  levels, silence level = floor + margin; long pauses shortened to a
  natural length; breaths next to words kept; cut at the quietest frame
  boundary nearby; equal-power crossfades that keep the exact length;
  hidden fillers from voiced stretches no word covers (off when the
  background is busy, as with music).

## Done

- Kit `Files.onDisk` (own commit).
- Cut planning with tests on quiet, noisy and music audio, hidden-filler
  islands, quiet edges, and even joins around fading sounds.
- Tables v2, actions, editor queue, real ffmpeg/speech/Claude layers,
  fakes, trim tests.
- UI: drawer trim controls, full screen with transcript, summary and
  chapters, version switch; Stories for every new State and failure.
- Fake-mode screenshots at phone and laptop widths.
- Real runs on three YouTube videos; fixes from them (island rule, quiet
  edges, even joins).
- README and changeset.

## Next

1. Finish the third real run; before/after audio sample.
2. Lint, tests, `ke-connect check`.
3. Delete this file.
