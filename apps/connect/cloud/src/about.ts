import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Cloud',
  version: manifest.version,
  description: manifest.description,
};
