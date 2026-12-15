# A Plugin page keeps one file per account

In the native Shell, a Plugin page keeps everything of one account in one
SQLite file, `replica/<account>`, in the pool `connect-plugin` on OPFS. The
file is `@kestack/replica-toolkit`'s: the kit gives its Storage the account as
the prefix. Every Computer's rows, the list of Computers and the Computer
picked are in it. The rest of
[ADR 0050](./0050-apps-keep-their-data-on-this-device-in-sqlite-on-opfs.md)
stands: why OPFS, the one pool, the Leader between tabs.

**Why.** One file per Replica and Computer needed the kit to know each file's
name to prune, measure and delete. With one file, an account that goes is one
deleted file, a Computer that goes is its rows deleted from the kit's Group,
and About is two SQL questions.

**What it costs.**

- A removed Computer's room in the file is used again by later rows, but the
  file shrinks only when the account goes. Rows are small; the large Files are
  in folders of their own, and go at once.
- About shows a Computer's rows as the bytes they hold, and counts the file's
  own overhead to the account.
- What an older page kept is not converted. At the first open the Computer
  picked is moved over and the old files are deleted; the rows come again from
  the Computers. `store/tree/older.ts` does this, and can go once no older
  page is installed.

## Considered

- **A file per Computer**: rejected. A list of every Computer would open
  several files, and pruning would be about files again.
- **Converting the old files**: rejected. Every row in them is a copy of what
  a Computer has.
