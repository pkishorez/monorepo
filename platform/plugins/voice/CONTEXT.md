# Voice

The words of `@kestack/plugin-voice`.

**Note**:
One recording of a voice with everything about it: its sound, its words and its Marks. It is live until it is stopped, and kept until it is removed.
_Avoid_: Recording (that is a state a Note is in), memo, clip

**Owner**:
Whose Note it is, in the app's own words, such as an account's id.
_Avoid_: User, account

**Word**:
One spoken word and when it was spoken. It is settled: it never changes again.
_Avoid_: Token

**Draft**:
The words after the settled ones, as the Engine hears them now. They may still change.
_Avoid_: Partial, interim, volatile

**Mark**:
A moment or a stretch of a Note that the person pointed at, with a label and any JSON.
_Avoid_: Marker, annotation, bookmark

**Wave**:
The loudness of the last two seconds, one peak for every 50 ms.
_Avoid_: Levels, spectrum

**Capture**:
What takes the sound from the microphone and keeps it. Each platform has its own.
_Avoid_: Recorder

**Engine**:
What finds the words in the sound: Apple's or TinyASR.
_Avoid_: Model (that is the file an Engine works with), transcriber
