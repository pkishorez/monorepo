export interface Scene {
  readonly name: string;
  readonly line?: string;
  readonly by?: 'others' | 'me';
}

export const SCENES: readonly Scene[] = [
  { name: 'My software factory', line: 'My software factory.' },
  { name: 'Effect', line: 'Everything stands on it.', by: 'others' },
  { name: 'Giants', line: 'Stand on their shoulders.', by: 'others' },
  { name: 'Toolkits', line: 'Hard things, made simple.', by: 'me' },
  { name: 'Kabuki', line: 'Every app, written one way.', by: 'me' },
  { name: 'Platforms', line: 'Write once. Run anywhere.', by: 'me' },
  { name: 'DevTools', line: 'See inside everything.', by: 'me' },
  { name: 'The factory', line: 'All of it, under one roof.' },
  { name: 'The world', line: 'This is where my apps live.' },
  { name: 'Take the factory tour.' },
];

export const WORLD = SCENES.length - 2;
export const LAST = SCENES.length - 1;
export const STARTS = WORLD + 0.35;
export const EMPTY = -0.4;
