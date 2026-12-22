# Workbench — Context

The words of `workbench.ts`, the file a project writes so DevTools' Workbench
can run its apps.

## Language

**Workbench**:
The apps one `workbench.ts` describes, run together on this machine. A
project may have several, and each worktree runs its own copy.
_Avoid_: stack, environment, compose file.

**App**:
One program of a Workbench: the folder it runs in, how it is built and run,
whether it serves, the env it takes and its instances.
_Avoid_: service, process.

**Instance**:
One running copy of an App, with its own state folder. An App has one, or
many when it says `instances: { many }`.
_Avoid_: replica, worker.

**Reference**:
What an App takes from another, such as `cloud.url`. Only an App that serves
and has one Instance has a `url` and a `port`.
_Avoid_: link, dependency.

**Definition**:
A Workbench as plain data: what `workbench()` gives back and DevTools reads.
_Avoid_: config, manifest.
