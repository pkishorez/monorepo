# The Assistant

A User asks in the **Assistant** tab, and an [agent](agents.md) on one of their
Computers does it, with the files and programs there. It works on when Connect is
closed on every device.

## Which Computer

- **It opens on the primary Computer**: the first one connected, until the User
  chooses another with **Always open on …**. Cloud keeps when each Computer was made
  primary, and the last one is. If it is removed, the one before it is primary again,
  and with none chosen, the one connected longest.
- **The name under the title switches.** Each Computer has chats of its own, and a new
  one lives on the Computer being looked at. Switching is not choosing another primary,
  and choosing one moves no chat.
- **A dot on the tab** says that a chat waits for an answer, on any Computer.
- **Away, its chats can be read**, from the copy on the device. Nothing can be asked
  until it is back.

## A chat

- **It begins with the first message**, and is called after its first line until
  the User renames it.
- **It stays with its agent.** Another model or account is another chat. When the agent
  is removed, the chat can be read and not gone on with.
- **The agent runs in the User's home folder and asks for no permission.** It may still
  ask the User a question, and the chat is **Waiting** until it is answered, on any device.
- **Remove** can be undone. A removed chat keeps its row and is deleted when Connect
  next starts.

## The Apps of a chat

```
Claude ── the chat's key ──▶ Connect server /mcp/chats/<chat> ──▶ an App here
                                                              └─▶ Connect server /mcp of another Computer
```

- **A chat may use every App on every Computer of the User**, but for those switched
  off for it. An App added later is on. `without` holds what is off, never what is on.
- **Each chat has an address and a key of its own**, on this Computer only. The key
  is made from the secret of this run, so it ends when Connect stops, and an agent
  never sees a Computer's key.
- **Computers ask each other directly.** Cloud answers each check-in with the User's
  Computers, how to reach each and which Apps it has. The Connect server keeps that
  until the next one. Nothing an agent does with an App goes through Cloud.
- **When several Computers have the same App**, its tools take `onComputer`, as
  [for any AI](apps.md#7-how-an-ai-uses-an-app).
- **A Computer that does not answer is asked for anew once**: this one checks in
  again and tries the new address. Still nothing, and the agent hears that it is
  away. A call that broke off midway is never made again by Connect, as it may have
  been done.
- **An App that is still starting is waited for**, up to four seconds, so an App just
  added is there for the first question.

### What waits for the User

Two things, each an **ask** the Assistant's Actor holds and never keeps on disk. The
agent's call stays open until the User answers on any device, and the chat is **Waiting**.

- **An App switched off for this chat**, when the agent wants it. Allowing it
  switches it on.
- **Anything an App calls a delete.** The agent writes the question itself, in
  `askFirst`, which every such tool must be given. Calls with the same question are
  asked once.

An ask goes with the call that waits for it: when the chat is stopped, the agent stops
waiting or Connect restarts, nothing was done.

This covers the Apps of Connect. An agent also has the User's files, terminal and own MCP
servers, and Connect asks nothing about those.

## What Connect keeps

Two kinds of table in `connect.sqlite`: one row for each chat, and one table of messages for
each chat, exactly as the agent said them. What is shown is worked out from those, never kept.

- A prompt is kept before it is handed over, so one asked just before a crash is
  asked again when Connect starts. A crash in the moment between handing it over and
  keeping that can ask it twice; it is never lost.
- What an agent was in the middle of when Connect stopped is not: the chat says so, and
  goes on from there with the next message.
- When something cannot be kept, such as on a full disk, the agent stops and the
  chat says why.

A device asks for what came after the last message it has. The chats and their messages come
separately, so a chat goes on listing the last prompt its agent took: the screen shows
it until its message is there, and never both.
