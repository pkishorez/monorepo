import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Connect server',
  description: manifest.description,
};
