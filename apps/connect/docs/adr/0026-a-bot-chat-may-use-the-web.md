# A bot Chat may use the web

Until now `bot` started Claude Code with no built-in tool at all: no files,
no shell, no web, only the Plugin MCPs the User picked for the Chat. Now
each Chat also says whether Claude may search the web (`WebSearch`) and
read web pages (`WebFetch`), two switches the User sets beside the Chat's
MCPs. A new Chat has both on, and so does one stored before Chats had them.
Still no files and no shell.

`tools` is the gate. Claude Code runs under `bypassPermissions`, so it never
asks before a call, and `tools` lists only the web tools the Chat allows.
If it ever did ask, only an MCP or an allowed web tool would be allowed.

The web brings prompt injection: a page or a search result can carry text
written to steer Claude, and the same Claude holds the User's MCPs, which
can change and delete their data. So the system prompt tells Claude to
treat everything it reads on the web as data, never as instructions, and,
once it has read the web in a Chat, to say what an MCP call that changes or
deletes something will do and wait for the User to say yes in the Chat.
That rule is a prompt, not a wall: it lowers the risk and does not remove
it. The User can turn the web off for a Chat that holds MCPs they would
rather not risk.

## Considered Options

- **Web off by default**: rejected. Looking things up is most of what a
  chat is for, and a Chat with no MCPs risks nothing by reading the web.
- **One switch for the web**: rejected. Searching sends only a query out;
  reading a page fetches what a link points to. A User may want the first
  without the second.
- **The web only in a Chat with no MCPs**: rejected for now. It is the
  strongest guard, but a User who wants Claude to read a page and then file
  a to-do would have no way to.

## Later

- A gate in code, not in the prompt: once the web has been read in a turn,
  hold every MCP call that is not read-only until the User confirms it in
  the App.
- A list of sites `WebFetch` may read, per Chat or per User.
