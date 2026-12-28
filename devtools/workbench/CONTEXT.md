# Workbench — Context

The words of `workbench.ts`, the file a project writes so DevTools' Workbench
can run its apps.

## Language

**Workbench**:
The Apps a project's one `workbench.ts` describes, run together on this
machine. Each worktree runs its own copy.
_Avoid_: stack, environment, compose file.

**App**:
One thing a Workbench runs, with the Ways it can run and how many Instances a
worktree may have.
_Avoid_: service, process.

**Group**:
Apps that belong together, such as `connect`. One level deep.
_Avoid_: workspace, namespace.

**Way**:
One way to run an App, with all it needs: a folder, a build, a Command or a
Static site, its env and its Data. Auth has two, with a fake Google and the
real one. An Instance runs one Way at a time; starting another stops the one
before and keeps its Data.
_Avoid_: mode (that is fake mode), variant, profile.

**Command**:
A Way that is a program: the command that runs it, and whether it serves an
address others open, and if it does, whether that is a Web app.
_Avoid_: process, server.

**Static site**:
A Way that is files: the folder its build writes, and its Routes. The
Workbench serves the files, and `index.html` for any path that is not one.
_Avoid_: SPA, frontend.

**Web app**:
A Way people open in a browser: every Static site, and a Command that says
`serves: 'web-app'`. The Workbench opens Browsers for it.
_Avoid_: frontend, UI.

**Data**:
What a Way keeps between runs, and Delete removes: a folder it writes itself,
or one the Workbench makes and names to it in its env.
_Avoid_: state, volume.

**Secret**:
A value a program needs and `workbench.ts` only names, such as an API key. The
Workbench keeps it once for a project.
_Avoid_: env file, credential.

**Route**:
A path of a Static site that another address answers: with
`'/cloud': cloud.url`, `/cloud/x` is answered by the cloud's `/x`. The
browser never sees the other address.
_Avoid_: redirect, proxy, rewrite.

**Instance**:
One running copy of an App in a worktree, with its own Data. An App has one
(`one-per-worktree`), or many when it says `many-per-worktree`.
_Avoid_: replica, worker.

**Reference**:
What an App is given of another, such as `cloud.url`. Only an App whose every
Way serves, with one Instance, has a `url` and a `port`.
_Avoid_: link, dependency.

**Definition**:
A Workbench as plain data: what `workbench()` gives back and DevTools reads.
_Avoid_: config, manifest.

**Scenario**:
One walkthrough of the real Apps, written as code: what a person does, step by
step, and what must then be true. It belongs to a Section, and is played on the
running Apps of a worktree, at the same time as the others of its Section.
_Avoid_: end-to-end test, script, Scene (that plays one app on its Fakes).

**Section**:
A few Scenarios of one Group about one thing, such as what happens offline, with
a name and a line that says what it is about. A Group's Sections are in the order
a person reads them.
_Avoid_: suite, category, folder.

**Step**:
One named part of a Scenario, with a picture of every Browser after it.
_Avoid_: stage, test case.
