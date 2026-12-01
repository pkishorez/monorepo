# Code and Bot keep Raw Records and project on read

Code keeps every record a Coding Harness gives it, as it came, in the
Instance's SQLite, and makes the Messages its Plugin UI draws from them
each time they are read, with the projector of the harness that wrote
them. A Projection is never stored. Bot moves to the same shape: until now
it stored only the parts it had already projected and threw the harness's
records away.

Stored projections are cheaper to read, but each one is a guess at what
the UI will need. A better projector, a new tool-call view or a harness
that changes its shape then reaches only new Sessions, and what a guess
left out is gone. Raw Records keep it all, so a projector can change and
every Session, old ones included, is drawn again by it. The old Code app
worked this way and nothing was ever lost.

Each harness's projector lives in ai-toolkit, beside the harness whose
records it reads, behind one abstraction every harness fills in. Keeping
Raw Records, and paging them, is each Plugin's, in its own table.

## Considered Options

- **Store the Projection, as Bot did**: rejected. Reads are cheaper, but
  every projector change splits old Sessions from new ones.
- **Store both**: rejected. Two truths to keep in step, for a read cost
  that has not been a problem.
