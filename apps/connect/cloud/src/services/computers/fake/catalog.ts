export const CATALOG = [
  {
    name: 'todos',
    title: 'Todos',
    about: 'A list of things to do, kept on the Computer it runs on.',
    enabledByDefault: true,
  },
  {
    name: 'bot',
    title: 'Bot',
    about:
      'Chats with Claude Code on a Computer, using the web and the tools you pick.',
    enabledByDefault: false,
  },
  {
    name: 'code',
    title: 'Code',
    about: 'Coding sessions in a project folder, with the harness you choose.',
    enabledByDefault: false,
  },
  {
    name: 'video',
    title: 'Video',
    about: 'Cuts the slow parts out of a video, and keeps a summary of it.',
    enabledByDefault: false,
  },
] as const;
