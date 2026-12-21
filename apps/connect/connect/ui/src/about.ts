import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Connect UI',
  description: manifest.description,
};
