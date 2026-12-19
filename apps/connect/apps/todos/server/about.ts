import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Todos server',
  description: manifest.description,
};
