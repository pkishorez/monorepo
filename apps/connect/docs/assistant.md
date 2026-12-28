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
