import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { AppView } from './actor-app/index.ts';
import { draw } from './draw.tsx';
import { browserProjectorLayer } from './services/projector/real/index.ts';

const Films = View.app(AppView, {
  layer: browserProjectorLayer,
  input: () => ({}),
  name: 'Films',
  attach: [connect()],
});

draw(<Films />);
