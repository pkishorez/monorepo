# Workbench — Context

The words of `workbench.ts`, the file a project writes so DevTools' Workbench
can run its apps.

## Language

**Workbench**:
The apps one `workbench.ts` describes, run together on this machine. A
project may have several, and each worktree runs its own copy.
_Avoid_: stack, environment, compose file.

**App**:
One part of a Workbench: a Command or a Static site, the env it is given and
its instances.
_Avoid_: service, process.

**Command**:
An App that is a program: its folder, how it is built, the command that runs
it, and whether it serves an address others open.
_Avoid_: process, server.

**Static site**:
An App that is files: its folder, how it is built, the folder its build
writes, and its Routes. The Workbench serves the files, and `index.html` for
any path that is not one.
_Avoid_: SPA, frontend.

**Route**:
A path of a Static site that another address answers: with
`'/cloud': cloud.url`, `/cloud/x` is answered by the cloud's `/x`. The
browser never sees the other address.
_Avoid_: redirect, proxy, rewrite.

**Instance**:
One running copy of an App, with its own state folder. An App has one, or
many when it says `instances: { many }`.
_Avoid_: replica, worker.

**Reference**:
What an App is given of another, such as `cloud.url`. Only a Static site, or a
Command that serves and has one Instance, has a `url` and a `port`.
_Avoid_: link, dependency.

**Definition**:
A Workbench as plain data: what `workbench()` gives back and DevTools reads.
_Avoid_: config, manifest.
