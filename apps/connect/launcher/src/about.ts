import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Launcher',
  version: manifest.version,
  description: manifest.description,
};
