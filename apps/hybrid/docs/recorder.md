# Audio recorder

Open **Hybrid → Device → Audio recorder** in Workbench. Allow the microphone
and speak for at least five seconds. Tap the picture as you describe it, or
press **Mark** for a bookmark. Stop, load the audio, and select a word or
marker to hear that moment. Selecting a marker also shows its JSON.

The first transcription downloads the English Whisper Tiny model. Audio and
transcripts stay local. Model files can be evicted by the browser. Recordings
belong to this installation or browser origin and are visible across account
switches. Delete a recording to remove its audio, markers and transcript.

## Add an interaction

The recorder accepts any JSON value. Give a drawing its own coordinate system
or store normalized positions, so they still work when the view changes size.

```ts
const recorder = yield * AudioRecorder;
const speech = yield * Transcription;
yield * recorder.start;
yield *
  recorder.addMarker('Highlight', {
    kind: 'stroke',
    image: 'landscape',
    points: [
      [0.2, 0.5],
      [0.4, 0.6],
    ],
  });
const recording = yield * recorder.stop;
yield *
  Stream.runForEach(speech.transcribe(recording), (snapshot) =>
    showTimeline(snapshot.items),
  );
```

The recorder measures milliseconds from captured frames at 16 kHz. A pause
adds no frames. A marker uses the latest audio buffer available when the
command reaches the recorder. Word times are model estimates. A missing end
time stays null. Markers in silence keep their own positions. Equal-time
markers keep insertion order and appear before words starting at that time.

The root Actor follows the recorder across routes. During capture, the
transcriber processes short windows, choosing a quiet cut near the end of
each. It saves the processed frame count with the words. On stop or reopen,
it processes the remaining audio for the selected recording. Opening another
recording switches transcription to that one.

## Check on a device

1. Record three spoken phrases. Mark the first, pause, resume, and tap the
   picture during the second. Navigate to another Hybrid page for the third.
   Return, stop and check that the pause is absent from playback.
2. On Android and iOS, switch apps and lock the phone while speaking. Check
   the saved audio after returning. Transcription may lag while the view is
   suspended. On Android also try Stop in the foreground notification.
3. Deny microphone permission, then grant it and retry. Interrupt capture
   with a call. Check the microphone indicator and the saved portion.
4. Terminate the app during capture, reopen and play the recovered audio.
   Force quitting ends capture. Recovery depends on committed local data.
5. Try a first recording offline. Confirm that you can play the audio even
   if transcription fails. Reconnect and retry transcription.

The web recorder writes PCM blocks to IndexedDB. Native apps write PCM to
private files. The recording index, markers and transcript checkpoints use
IndexedDB on all three platforms. Clearing site data can remove the index.
PCM costs about 1.9 MB per minute. Playback assembles a WAV in memory, so
test long recordings on a target phone before relying on them.
