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
  via ai-toolkit: cuts and summary). Pure cut planning in `server/edit/`.
- Natural cuts: noise floor from the 10th percentile of 10 ms frame
  levels, silence level = floor + margin; long pauses shortened to a
  natural length; breaths next to words kept; cut at the quietest frame
  boundary nearby; equal-power crossfades that keep the exact length;
  hidden fillers from voiced stretches no word covers (off when the
  background is busy, as with music).

## Done

- Read the plan, rules, ADRs, kit, existing plugin and the old pipeline.

## Next

1. Kit: `Files.onDisk`, test, own commit.
2. Tables v2 + snapshot; actions; plugin.
3. Pure planner + tests (quiet/noisy/music audio via ffmpeg).
4. Services real/fake; editor queue (cancel, restart, missing Claude).
5. UI: drawer trim controls, full screen (player, transcript, summary,
   chapters, switch, time saved), Stories.
6. Real runs on 2–3 YouTube talks; report.
7. Lint, tests, `ke-connect check`, README; screenshots.
