import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Todos UI',
  version: manifest.version,
  description: manifest.description,
};
