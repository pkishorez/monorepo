# Scenarios are in Sections

**Status:** accepted. Amends [ADR 0026](./0026-build-what-changed-and-play-together.md)
and [ADR 0027](./0027-scenarios-play-in-the-worktree.md)

A group's Scenarios were the files of one folder, in the order of their names, and
all of them played at once. With fifteen of them the page was a list that said
nothing of what is covered, and fifteen browsers and Computers at once is a lot to
ask of the machine a person works on.

- **A group names one file**, whose default export is its Sections, in the order a
  person reads them. A Section has a name, a line on what it is about, and its
  Scenarios by id.
- **The Scenarios of a Section play at the same time, and Sections one after another.**
- **A browser may have a name**, such as Phone, and each of its pictures says it.
- **A Section can be played by itself**, as `connect/live`.

## Considered

- **A folder for each Section.** Its name and its line would need a file beside the
  Scenarios, and its order a number in its name.
- **A Section named in each Scenario.** The order and the line would have no home.
