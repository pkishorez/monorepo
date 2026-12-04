# Projects and Where

How the server opens Projects and puts a new Session in its Where (Code's
`openProject`, `branches` and `startSession` Operations, on
`src/server/actor-code/logic/operations/folders.ts` and `where.ts`). The words are in [../../../CONTEXT.md](../../../CONTEXT.md);
the decisions in `.claude/specs/code-plugin.md`, "Projects and Where".

## Folders

- Only home and the folders below it, symlinks followed: a path that is
  above home, or a link that leads out of it, is `OutsideHome`. A path is
  written as the User would: `~`, `~/code`, absolute, or below home.
- `ListFolder` lists folders only, sorted as a person reads them, at most
  100 (`truncated` says there are more: ask with a query). A query keeps the
  names holding it, any case; hidden folders show only for a query starting
  with `.`.
- `CreateFolder` makes one folder in a folder that exists, never its
  parents, and lists it. `OpenProject` gives the folder's Project, the one
  there already if it was opened before.

## The Where line

`Branches` reads the repository the Project's folder is in. The **main
folder** is the worktree holding the Project's folder. A Session belongs to
the worktree its folder is in (the innermost one); only active Sessions
count, and a Settled one while it still runs. A remote branch is listed
only while no local branch has its name.

## Putting a Session in place

`where.start(input, report, start)` does it in three steps, one start at
a time per repository (a claim kept in Code's Model) so its checks hold
until the Session is stored:

1. **Plan**, before git changes anything.
   - Here, or a branch out in some folder already, runs in that folder. A
     branch is never out in two folders.
   - A remote branch `origin/x` makes the local `x` following it; a local
     `x` that follows something else is refused.
   - A new branch is checked first: a name git takes, not taken, from a
     base that is there and has a commit. No name: `code/<session id>`,
     renamed from the title later by `nameBranch` to `code/<slug>` (`-2`
     and on when taken), unless it follows a remote branch by then.
   - A new worktree goes in `<PLUGIN_DATA>/worktrees/<project>/<session>`,
     in the same sub-folder as the Project's folder is in its repository.
   - Switching the main folder is refused while a Session runs there or it
     has uncommitted changes (new files count), and fails
     `SwitchNotConfirmed` while idle Sessions there would see another
     branch, until the User says yes (`confirmed`).
2. **The git step**, reported running then done: `switchingBranch` or
   `makingWorktree`.
3. **`start`** runs in the folder prepared. If the step or `start` fails, or
   is stopped, the step is taken back as far as it got: the main folder
   goes back to its branch (or commit), a worktree made, whole or half,
   goes, and a branch made goes while it is out nowhere.

Git's own words go to the log. The User reads `GitFailed` in plain words
(`real/where/words.ts`): uncommitted changes in the way, a name taken, a branch
gone, a branch out elsewhere, git busy, a bad name.

## The git Edge

`src/server/services/git/`: `real/` runs the `git` on PATH with a time limit, no
password prompt and English output, sorting its errors into a `GitFailure`;
what a caller names goes after `--end-of-options`. `fake/` is a Fake with
knobs that keeps repositories in memory (worktrees, remote branches,
changes, an empty repository): `FailNext` fails its next switch, worktree
or rename, whole or half done, and `SetChanged` gives a folder uncommitted
changes or takes them away. Fake mode opens `~/code/app` (a worktree on `feature/login`,
remote branches) and `~/code/site` (uncommitted changes).
