export const ESSAY =
  'Write a 500-word essay about the history of sailing. No tools, no headings.';

export const STOP_ESSAY =
  'Stop the essay now. Reply with exactly the word: steered';

export const remember = (number: number) =>
  `The current number is ${number}. Reply with only: ok`;

export const RECALL =
  'What is the current number? Reply with only the number, no tools.';

export const touch = (file: string) =>
  `Run the shell command \`touch ${file}\` in the current folder, asking for permission if you need it, then reply with only: done`;

export const background = (command: string) =>
  `Run the shell command \`${command}\` once with your shell tool, as a background task that keeps running. You must really run it. Run nothing else, and never sleep or wait for it: as soon as it has started, end your turn by replying with only: started`;

export const SUBAGENT =
  'Start one subagent with your subagent tool and give it this task: "Run the shell command `echo from-below` and report what it printed." Never run the command yourself. Wait for the subagent, then reply with only what it reported.';
