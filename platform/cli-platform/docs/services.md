# The services

What each service promises, and how.

```
~/.local/share/kestack/connect/production/
├── settings.json                    a Folder `json` file
├── connect.db                       a Database
├── running.sock                     the SingleInstance running now
├── logs/background.log              what the background program prints
├── background/
│   ├── info.json                    what was turned on
│   ├── node-e1a97e14c99c            the Node it runs on
│   └── program/launcher.mjs         the copy of the program that runs
└── downloads/
    ├── connect-server-a3f9c2d41b07/
    │   ├── info.json                name, address, SHA-256, size, when last used
    │   └── server.js                the file as downloaded
    └── cloudflared-5b20d1c88e13/
        ├── info.json
        ├── cloudflared-darwin-arm64.tgz
        └── unpacked/                only if `getUnpacked` was asked
```

## Folder

- A name that leads out of the folder is refused.
- A `json` file is written whole beside the old one, then takes its place, so a crash never leaves half a file.
- A key missing from the file holds its default. A key the Schema does not know stays in the file, so an older program does not drop what a newer one wrote.
- A damaged file reads as the defaults. The next `set` keeps it as `<name>.damaged`.
- One file belongs to one program. Two programs setting the same file at the same moment may lose a change; what several programs write goes in a Database.

## Downloads

- What is downloaded arrives in a hidden folder, is checked, and only then takes its name.
- Every downloaded file can be run, as a file alone does not say whether it is a program.
- An archive is anything the system's `tar` opens. `.tar.gz` opens everywhere and keeps which files are programs.
- `getAt` keeps no `info.json` and is never cleaned up: the file is the caller's. It arrives beside its name as a `.part` file, is checked, and only then takes the name, so a half download never looks finished.
- Every `get` and `getUnpacked` marks the download as used. Nothing is deleted until `cleanUp` is called, and what it deleted is downloaded again when next needed.

## Processes

- A program runs on the Node running now, as `node <file>`.
- It gets the environment given, and of this program's own only the names in `passOn`, or all of it when `passOn` is `everything`.
- What it prints goes to this program's output, each line marked with its name. The last 20 lines are kept for `ended`.
- Closing the Scope asks it to stop, and kills it when it has not stopped within `stopWithin`.

## Background

| System | Kept running by              | Its file                                                     |
| ------ | ---------------------------- | ------------------------------------------------------------ |
| macOS  | launchd, as a Launch Agent   | `~/Library/LaunchAgents/kestack-<app>-<environment>.plist`   |
| Linux  | systemd, as a User's service | `~/.config/systemd/user/kestack-<app>-<environment>.service` |

- A program given its own `folder` has the first 8 characters of that folder's SHA-256 after its name, so it runs beside the others.
- The program is one JavaScript file that needs no other beside it.
- It gets the `PATH`, `KESTACK_HOME` and `XDG_DATA_HOME` of the terminal that turned it on, and no other variable.
- On Linux the service is asked to run with nobody logged in, so it stays up on a server after the terminal closes. Where that is refused, a warning gives the command that allows it.
- A Linux without systemd, such as Alpine or most containers, is refused with the reason.
- `turnOn` ends when the computer says the program is running, which is before the program itself is ready.
- `cleanUp` never takes away the Node of a background program: the program keeps a link of its own to it.
- The log is never shortened.

## SingleInstance

A program listens on a socket file, and the system closes it when the program dies, however it dies. The next one finds nobody answering and takes its place. When several start at once, the last to take the file wins and the others see it. A path too long for a socket, about 100 characters, is replaced by a short one in `/tmp`.

## Testing

- `pnpm test` runs everything that changes nothing outside a temporary folder.
- `pnpm test:e2e` turns a real background program on and off on this computer, and downloads Node.
- `pnpm test:linux` starts a Linux with systemd in Docker, runs both there, then restarts it and checks that the program is running again.
