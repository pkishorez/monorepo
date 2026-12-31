export interface Scene {
  readonly name: string;
  readonly line?: string;
  readonly by?: 'others' | 'me';
}

export const SCENES: readonly Scene[] = [
  {
    name: 'My software factory',
    line: 'I make each piece once. Then I build whole apps from them.',
  },
  { name: 'Effect', line: 'Everything stands on it.', by: 'others' },
  { name: 'Giants', line: 'Stand on their shoulders.', by: 'others' },
  { name: 'Toolkits', line: 'Hard things, made simple.', by: 'me' },
  { name: 'Kabuki', line: 'Every app, written one way.', by: 'me' },
  { name: 'Platforms', line: 'Write once. Run anywhere.', by: 'me' },
  { name: 'DevTools', line: 'See inside everything.', by: 'me' },
  { name: 'The factory', line: 'All of it, under one roof.' },
  { name: 'The world', line: 'A whole city of apps.' },
  { name: 'Take the factory tour.' },
];

export const WORLD = SCENES.length - 2;
export const LAST = SCENES.length - 1;
export const TURNS = WORLD - 0.5;
export const LEAVES = WORLD + 0.35;
