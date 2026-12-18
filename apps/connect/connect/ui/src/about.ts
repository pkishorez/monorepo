import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Connect UI',
  version: manifest.version,
  description: manifest.description,
};
