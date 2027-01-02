# How addresses work

Every place in Connect has an address, on the web and in the phone app. The words are in
[CONTEXT.md](../CONTEXT.md).

| Address                                              | Place                                                           | Back goes to |
| ---------------------------------------------------- | --------------------------------------------------------------- | ------------ |
| `/`                                                  | the Computers                                                   |              |
| `/settings`                                          | Settings                                                        | `/`          |
| `/computers/<computer>`                              | a Computer                                                      | `/`          |
| `/computers/<computer>/agents/<agent>`               | an agent                                                        | its Computer |
| `/assistant`                                         | the Assistant, on whichever Computer it opens                   | `/`          |
| `/assistant/<computer>`                              | the chats of a Computer                                         | `/`          |
| `/assistant/<computer>/chats/<chat>`                 | a chat                                                          | the chats    |
| `/assistant/<computer>/chats/<chat>/agents/<agents>` | an agent of a chat, after those that asked it, with `~` between | who asked it |
| `/assistant/<computer>/archived`                     | its archived chats                                              | the chats    |
| `/assistant/<computer>/archived/<chat>`              | an archived chat, and the agents in it as in any chat           | the archive  |
| `/apps/<app>`                                        | an App                                                          | `/`          |
| `/apps/<app>/<computer>/<collection>/<id>`           | a thing in an App, such as a todo or a video                    | the App      |

- **The address follows the place, never the other way round.** Where the User is lies in one
  spot, the `at` of the Actor `Tabs`. One Worker shows its address, and another turns Back,
  Forward and a link into the same Message a press sends.
- **Back goes up**, not to what was seen before: from a thing to its App, from there to the
  Computers. So a link opened from outside has somewhere to go back to.
- **Forward goes down again**, until something else is opened.
- **What is open over a place comes first.** Back leaves a full screen or closes a question,
  and the address stays.
- **A link shows only what its User may see.** It holds ids and nothing else. Signed out, the
  User signs in and is there. Someone else finds nothing at it.
- **What is gone is never a blank page.** A Computer or an App that is gone is `/`. A chat or a
  thing in an App that is gone says so, with its list one Back away.
- **An App never sees the address.** It says which thing it shows with `Things.show`, and hears
  in `Things` which one to show.
- **An address ends at a thing.** A drawer, a scroll position or a moment in a video has none.

They are written once, in
[`address.ts`](../connect/ui/src/actor-connect-ui/children/actor-tabs/shared/address.ts).
Only the Service [`Address`](../connect/ui/src/services/address/contract/index.ts) touches the
browser's history.

Not yet: a link does not open the phone app, only the website.
