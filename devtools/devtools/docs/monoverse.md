# CONTEXT — monoverse

Glossary for Monoverse: one Monorepo or Single Package shown as its folder
tree, because the folders are the forest the files cannot show. Definitions
only; no implementation detail.

## Language

**Monoverse**:
The DevTools Tool, and the collection of Monorepos and Single Packages a
developer has added to it, each shown as its Folder tree: which Packages it
holds, how its folders import each other, where they break their monoverse.json rules,
and what changed.
_Avoid_: Monorepo Tool, Workspace view

**Monorepo**:
A folder whose Packages are listed by its `pnpm-workspace.yaml` or by the
`workspaces` field of its `package.json`. It is one of the two things a user
adds to Monoverse and the universe every one of its Packages belongs to. A
folder that lists them in neither place is not a Monorepo, and neither is a
monorepo nested inside another.

**Single Package**:
A folder with a `package.json` that lists no workspace packages. It is the
other thing a user adds to Monoverse, and it is its own one Package: opening
it goes straight to its Package view.
_Avoid_: standalone package, single-package repo, project

**Package Manager**:
The tool a Monorepo or Single Package is managed with: pnpm, npm, yarn, or
bun. It has no bearing on which Packages exist or how they depend on each
other.
_Avoid_: Workspace tool, client

**Package**:
One node of a Monorepo or Single Package; in a Monorepo, a folder matched by
its workspace globs that holds a `package.json`. Apps, libraries, toolkits
and devtools are all Packages. The Monorepo root's own manifest is not a
Package; a Single Package's root is its one Package.
_Avoid_: Workspace, member, app, project

**Package dependency**:
One Package naming another Package of the same Monorepo in any field of its
manifest, matched by name alone. How the version is written has no bearing;
sharing a name with a Package is what makes a dependency internal.
_Avoid_: workspace dependency, internal link

**Dev dependency**:
A Package dependency named only in `devDependencies`. Drawn like any other.
_Avoid_: dev edge, test dependency

**Package cycle**:
Two or more Packages that depend on each other in a loop. A finding wherever
it appears, drawn red.
_Avoid_: circular dependency

**Folder tree**:
The git-known files of a Project, or of one Package, in their real folders.
Git-ignored files are never in it. It is what every Monoverse view draws;
everything else is drawn on it.
_Avoid_: file list, outline, graph

**Repo view**:
The Folder tree of a whole Monorepo, each Package closed into one row.
_Avoid_: monorepo graph, package cards

**Package view**:
The Folder tree of one Package, shown alone from the Repo view.
_Avoid_: drill-down

**monoverse.json**:
The file beside a Package's `package.json` that turns its rules on, the
same for `monoverse lint` and for Monoverse: the files it ignores, and its
Areas, each with a preset or its own rules, and the doors, exceptions and
restrictions it adds, each with its reason. A Package without one is
drawn but never checked.
_Avoid_: lint config

**Area**:
A folder of a Package with rules of its own in the Package's monoverse.json,
under `areas`. A file follows the Area with the longest folder that holds
it. Without a monoverse.json that can be read, the whole Package is its one
Area, with no rules.
_Avoid_: Source root, zone

**Ignored file**:
A file of a Package in none of its Areas: drawn like any other, and never
checked.
_Avoid_: excluded file, git-ignored file (never shown at all)

**Connection**:
Some file inside one folder importing some file inside another, drawn as a
line between the two as the Folder tree is open. Selecting a folder shows only
the Connections that cross its border, never what happens inside it. A
Connection to something inside a closed folder ends at that folder.
_Avoid_: edge, dependency (that is a Package dependency), link

**Exception**:
One import a Package's monoverse.json lets through although it is beside or
above the importing file: through a door such as `logic/shared/` or a
`contract/`, through a door the monoverse.json names, or through one of its
`exceptions`, each with the reason it gives. Drawn like any import allowed.
_Avoid_: allowed import, waiver

**Door**:
A folder, or one source file, open to everything inside the folder that
holds it: one a preset opens by name, such as `logic/shared/` or a
`contract/`, or one the monoverse.json names with its reason, as
@kestack/monoverse lists them.
_Avoid_: public folder

**Shown alone**:
One folder or Package being all the Folder tree shows, its files no longer
far to the right. The names above the tree say where it is, and each leads
back out to itself.
_Avoid_: zoom, drill-down, focus

**Uses / Used by**:
The two directions of a Connection from what is selected: what it imports, in
blue, and what imports it, in orange.

**Check**:
What a Package's monoverse.json makes of its imports at a branch, worked
out on the server by @kestack/monoverse, the engine `monoverse lint`
runs, on the branch's files on disk: its worktree, or for a branch none
has checked out, a copy of its commit. None without the file, a sentence
saying why when the file cannot be read, or its Violations and Warnings.
_Avoid_: lint run, analysis

**Violation**:
One import, from a file its monoverse.json checks, that its rules or a
restriction forbid, or a contract that breaks them, with `monoverse
lint`'s own sentence saying why and what to do, at its line and column:
drawn red, and marked by a dot on the file, every folder above it, and the
Package. An exception that lets nothing through, or a restriction that
covers no file, is one on the monoverse.json itself, as is a door no import
needs. Modules of one Package that import each other in a cycle are one too,
at the import that closes it. A Package cycle is drawn red too, but is never
a Violation.
_Avoid_: error, lint failure

**Warning**:
What `monoverse lint` says of a Package without failing it: so far, that an
area of its monoverse.json names more than three doors and exceptions, told
for each such area. Listed with the
selection that holds the monoverse.json, never marked up the tree.
_Avoid_: soft violation

**Project list**:
The first page: the Projects already added, newest first, each opened by a
tap or taken off the list, with Undo in its place.
_Avoid_: project picker, project switcher

**Folder picker**:
Where a folder is found to add as a Project: it walks folders from the home
folder down, searches the one shown, and goes to a path typed or pasted.
_Avoid_: open dialog

**Branch**:
The branch whose files Monoverse shows. A branch some Worktree has checked
out is read from that Worktree's folder, uncommitted work included; any other
is read from git at its last commit, never checked out. It starts at the
branch the Project's own folder is on.
_Avoid_: ref, checkout

**Compare to**:
The branch changes are measured against: from where the Branch left it (their
merge-base) to the Branch. It starts at `main`, else `master`, else
`develop`, and on that branch itself at the last commit. The last commit, the
first choice, measures against the Branch's own
last commit, so only the work not yet committed shows; a Branch no Worktree
has checked out has none.
_Avoid_: Base ref, target branch

**Changes**:
The tree of only the files that differ from Compare to, each marked by its
Change status and each folder by what changed inside it. A file opens as its
diff.
_Avoid_: Git mode, Lens

**Change status**:
One file's standing against Compare to: added (green), modified (yellow) or
deleted (red). A deleted file is shown where it stood.

**Selection**:
The one row of the tree picked out. It decides what is beside the tree: a
file's contents, or the Connection picture of a folder or Package. Its Connections
are drawn in the tree.
_Avoid_: focus, active row

**Explore**:
The tree with the rows the Selection connects to tinted, beside the
Connection picture.
_Avoid_: graph view, canvas

**Connection picture**:
The Selection in the middle, a box for each thing that uses it on one side
and for each it uses on the other, the most connected first. Choosing a box
moves the Selection there.
_Avoid_: graph, diagram

**Kabuki app**:
A Package that holds an `actor-*/stories/index.ts`. Its Package view leads to
its Pictures.
_Avoid_: Kabuki package

**Pictures**:
What each Story of a Kabuki app shows, on a phone and on a desktop, as
`devtools kabuki --shots` saves them in the Package's `.shots` folder. Taking
them again replaces each in place. A Branch no Worktree has checked out has
none.
_Avoid_: shots (in the UI), screenshots, gallery

**Run**:
What playing one Story said as its Picture was taken: every step, whether it
worked, and why the Story failed, if it did.
_Avoid_: log, output
