# Platforms

|                   | Records with                      | Words by                        | Goes on when left              |
| ----------------- | --------------------------------- | ------------------------------- | ------------------------------ |
| iOS app, 26 or up | AVAudioEngine                     | Apple, then TinyASR if it fails | Yes                            |
| iOS app, before   | AVAudioEngine                     | TinyASR                         | Yes, its words come later      |
| Android app       | AudioRecord, a foreground service | TinyASR                         | Yes, its words come later      |
| Browsers          | An AudioWorklet                   | TinyASR                         | As long as the browser lets it |

`support` is `Unavailable` in an app built before this plugin was added
(`AppLacksPlugin`), and in a browser without a microphone or an AudioWorklet
(`NoMicrophone`), such as a page that is not on https.

The sound is 16 kHz, one channel, 16 bits: about 1.9 MB a minute. Playback
builds a WAV in memory, so try long Notes on a phone before relying on them.

## iOS app

- The sound goes to a private file, out of backups. All recording work is on a
  queue of its own, never on the thread that takes touches.
- iOS owns Apple's model and gets it once if the phone has none. Apple's engine
  reads the file itself, so no sound passes through the page. The simulator has
  no such engine, and uses TinyASR.
- Haptics stay on while it records, so a tap may be faintly heard.
- A phone call, or Siri, pauses the Note. `resume` goes on.
- Other headphones, or none, change nothing: it goes on with the microphone there is now.

## Android app

- The foreground service shows a notification with the app's name and **Stop**.
  Stopped there, or with the app swiped away, the Note is `Interrupted`.
- The plugin declares the microphone, service and notification permissions in its
  own manifest. It asks for the notification with the microphone, from Android 13,
  and records without it too.
- During a phone call Android gives the Note silence. It is not paused.

## Browsers

- The sound goes to IndexedDB about four times a second, so a crash can lose the
  last quarter of a second.
- A browser may evict what a site keeps, the speech model too. It is then
  fetched again, from Hugging Face at a fixed revision.

## After a crash

A Note that was live when the app ended is `Interrupted` in the list, with all
that was kept. On every platform the list, Marks and words are in IndexedDB, so
clearing the site's data loses them.

## Check on a device

1. Record three phrases, and pause between two. The pause is not in the playback.
2. Switch apps and lock the phone while speaking. The sound is all there; the
   words catch up after you return.
3. Refuse the microphone, then allow it and try again. Interrupt with a call: the
   Note is paused, and what was said is kept.
4. End the app while it records, and open it again. On Android its notification goes
   with the app.
5. Put in and take out headphones while speaking. It goes on, with both microphones.
6. Record offline the first time. The sound plays; the words come with `write`
   once there is a network.
