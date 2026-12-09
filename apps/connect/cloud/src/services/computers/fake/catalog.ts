export const CATALOG = [
  {
    name: 'todos',
    title: 'Todos',
    hash: '4c1e9a07b2d35f86e0a4c7b19d2e3f5a6b7c8d9e0f1a2b3c4d5e6f708192a3b4',
    line: 'Lists that sync across your Computers',
    minConnect: '0.4.0',
    about: 'A list of things to do, kept on the Computer it runs on.',
    enabledByDefault: true,
  },
  {
    name: 'bot',
    title: 'Bot',
    hash: '9e2f71c0a5b84d36f1e2a3b4c5d6e7f8091a2b3c4d5e6f7a8b9c0d1e2f3a4b5c',
    line: 'Picks the tools it may use',
    minConnect: '0.4.0',
    about:
      'Chats with Claude Code on a Computer, using the web and the tools you pick.',
    enabledByDefault: false,
  },
  {
    name: 'code',
    title: 'Code',
    hash: 'b7d03e5c91fa2846c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3',
    line: 'Sessions open in their project folder',
    minConnect: '0.5.0',
    about: 'Coding sessions in a project folder, with the harness you choose.',
    enabledByDefault: false,
  },
  {
    name: 'video',
    title: 'Video',
    hash: '2a6c8e40d1f3b5a7c9e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3',
    line: 'The first',
    minConnect: '0.3.0',
    about: 'Cuts the slow parts out of a video, and keeps a summary of it.',
    enabledByDefault: false,
  },
] as const;
