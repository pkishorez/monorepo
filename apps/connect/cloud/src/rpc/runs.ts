import type { Computer, Run } from '../services/index.js';

export const runOf = (computer: Computer, plugin: string): Run =>
  computer.runs.find((run) => run.plugin === plugin) ?? {
    plugin,
    runner: 'process',
    running: true,
  };
