---
'@kestack/connect-plugin-video': patch
---

Video trims a saved video on its Computer into a shorter copy, and shows its transcript, summary and chapters.

- Four choices: Fillers takes out "um" and "uh" and keeps every pause; Light, Normal and Heavy also shorten long pauses, more each time, and from Normal on, Claude takes out sponsor reads, asks to subscribe and filler talk. The original stays, and "Original" or "Trimmed" picks which one plays.
- Cuts sound natural: each video's own background level sets what counts as quiet, a long pause is shortened rather than removed, a breath next to a word stays, each cut sits at the quietest point with a short crossfade and both sides at an even level, and picture and sound stay in sync.
- Speech is heard on the Computer with Parakeet (English only) through sherpa-onnx. The model and runtime download on the first trim, with progress, resume and checksums, into the Plugin's own Files. A video not in English says so.
- Without Claude, pauses and fillers are still trimmed, and the trim says what is missing.
- New actions, for the UI and agents alike: `trim_video`, `cancel_trim`, `video_transcript` and `video_summary`; `save_video` takes an optional `trim`. Long work answers at once and `video_info` says how far it is.
- The player has the trim choices, progress in plain steps with Cancel, and a full-screen view with the video beside a transcript that follows playback and jumps on a tap, and the summary with key points and chapters. A trim cut short by a restart carries on.
- A video link shared from another app on the phone to Video is saved to the Computer you last picked. A trimmed copy can be kept on the phone too, and it goes once the video is trimmed again or removed.
