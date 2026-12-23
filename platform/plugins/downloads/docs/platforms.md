# Platforms

| Where                         | What downloads                      | Goes on in the background | Where the files are                                  |
| ----------------------------- | ----------------------------------- | ------------------------- | ---------------------------------------------------- |
| iOS app                       | The system, a background URLSession | Yes                       | `Library/Application Support/kestack-downloads`      |
| Android app                   | The app, in a `JobScheduler` job    | Yes, within limits        | `files/kestack-downloads`                            |
| Browser and PWA               | The page                            | No                        | The site's private files (OPFS), `kestack-downloads` |
| Desktop app, or an app before | The page                            | No                        | The same as a browser                                |

On every platform a cut connection is tried again from where it stopped, and
an HTTP error is `Failed` at once, keeping what was saved.

## iOS app

- The system does the download outside the app, so it goes on when the app is
  suspended or ended by the system. What it finished meanwhile shows at the
  next open.
- When a person swipes the app away in the app switcher, iOS stops its
  downloads. They carry on at the next open.
- The files are left out of iCloud backups, and iOS does not clear them.
- iOS may slow a download on a poor network or in Low Power Mode.
- The system ties what it saved to the address, so `start` with a new `url`
  starts over.

## Android app

- The job goes on with the app in the background and the screen off, and
  carries on after a restart of the phone.
- On battery, about four minutes after the screen goes off, Android starts to
  put the phone to sleep and stops the job. It lets jobs run again in short
  turns, and fully once the phone wakes, which may take up to a minute.
- Android stops a job after about 10 minutes, and gives an app used lately
  about 20 minutes of jobs an hour. The download carries on when Android runs
  the job again: usually in seconds, later when the hour is used up.
- When Android ends the app itself during a download, it runs the job again
  when it chooses: at once or many minutes later. Opening the app carries on.
- A server that does not answer for about half a minute, with the network up,
  is `Failed`; `resume` carries on.
- After "Force stop" in Settings nothing runs until the app is opened.
- At most four files download at once.

## Browser

- The page downloads, so closing it stops the download. It carries on at the
  next visit, in whichever tab opens first.
- The browser may clear a site's files when the device is full. The package
  asks it not to; Safari also clears a site unused for a week unless it is on
  the Home Screen.
- Checking a `sha256` reads the whole file into memory: leave it out for films.
- The file's server must allow the site with CORS, and expose `ETag` and
  `Content-Range`, so that a changed file is noticed.

## Not here yet

- Progress outside the app: the Dynamic Island and Android's notification.
  With that notification Android lets a download a person started run without
  the limits above.
- A desktop half, so that downloads go on with the window closed.
