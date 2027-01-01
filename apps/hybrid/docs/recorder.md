# Audio recorder

Open **Hybrid → Device → Audio recorder** in Workbench. Allow the microphone
and speak for at least five seconds. Tap the picture or press **Mark** to
save a moment. Draw across the picture while speaking to highlight every word
that overlaps the stroke. Stop and tap **Play**, a word, or a marker to replay
the recording with the drawing.

Audio and transcripts stay local. A browser can evict the speech model, which
is then downloaded again. Recordings
belong to this installation or browser origin and are visible across account
switches. Delete a recording to remove its audio, markers and transcript.

## Add an interaction

The recorder accepts any JSON value. Give a drawing its own coordinate system
or store normalized positions, so they still work when the view changes size.

```ts
const recorder = yield * AudioRecorder;
const speech = yield * Transcription;
yield * recorder.start;
yield * recorder.addMarker('Bookmark', { page: 2 });
const stroke = yield * recorder.beginMarker('Drawing', { image: 'landscape' });
const points = yield * collectStroke;
yield * stroke.update({ image: 'landscape', points });
yield * stroke.end;
const recording = yield * recorder.stop;
yield *
  Stream.runForEach(speech.transcribe(recording), (snapshot) =>
    showWords(snapshot.words, snapshot.draft),
  );
```

The recorder measures milliseconds from captured frames at 16 kHz. A pause
adds no frames. A marker uses the latest audio buffer available when the
command reaches the recorder. Markers in silence keep their own positions. Equal-time
markers keep insertion order and appear before words starting at that time.

The root Actor follows the recorder across routes. During capture, the
transcriber revises the grey draft words as more speech arrives. It
settles them as it becomes sure, and all of them when you pause the recording
or stop. It saves how far the settled words reach with the words. On stop or reopen,
it processes the remaining audio for the selected recording. Opening another
recording switches transcription to that one.

## Who finds the words

English only. Two engines answer the same way, and the page asks the first one
that is there:

1. **Apple**, in the iPhone app on iOS 26 and later. iOS owns the model, and
   gets it once if the phone has none. The app reads the recording's own file,
   so no audio passes through the page.
2. **TinyASR**, everywhere else: browsers, Android, older iPhones and the
   simulator. It runs in a Worker of the page. Its model is about 35 MB, comes
   from Hugging Face at a fixed revision the first time, and stays in
   IndexedDB, so it works offline from then on.

If Apple's engine fails, TinyASR goes on from the last settled word, from the
saved audio. The recorder says who is listening while it records: "Words by
Apple" or "Words by TinyASR".

Both give each word its own time, after a silence too. The program in
`plugins/transcription/tiny-asr/` is [TinyASR](https://github.com/dkaraush/tinyasr)
at `c2e03f26`, with its license beside it. The `relaxed` build is about a
quarter faster, and is used where the browser can run it.

## What keeps it light

- While recording, one status call answers from memory: the length, the state
  and the last two seconds of loudness. It never reads the audio.
- On iPhone all recording work runs on a queue of its own, never on the thread
  that takes touches.
- The transcriber gets each part of the audio once, five times a second.
- The model loads when the recorder opens, if there is a recording, or as the
  first one starts.
- Haptics stay on while the iPhone records, so a tap may be faintly heard in
  the audio.

## Check on a device

1. Record three spoken phrases. Mark the first, pause, resume, and tap the
   picture during the second. Draw across several words. Navigate to another Hybrid page for the third.
   Return, stop and check that the pause is absent from playback.
2. On Android and iOS, switch apps and lock the phone while speaking. Check
   the saved audio after returning. Transcription may lag while the view is
   suspended. On Android also try Stop in the foreground notification.
3. Deny microphone permission, then grant it and retry. Interrupt capture
   with a call. Check the microphone indicator and the saved portion.
4. Terminate the app during capture, reopen and play the recovered audio.
   Force quitting ends capture. Recovery depends on committed local data.
5. In a browser, try a first recording offline. Confirm that you can play the audio even
   if transcription fails. Reconnect and retry transcription.

The web recorder writes PCM to IndexedDB about four times a second, so a crash
can lose the last quarter of a second. Native apps write PCM to private files
as it comes. The recording index, markers and transcript checkpoints use
IndexedDB on all three platforms. Clearing site data can remove the index.
PCM costs about 1.9 MB per minute. Playback assembles a WAV in memory, so
test long recordings on a target phone before relying on them.
