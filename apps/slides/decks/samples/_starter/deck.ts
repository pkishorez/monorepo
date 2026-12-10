import { defineDeck } from '@slides/kit';
import cover from './slides/cover.tsx';
import idea from './slides/idea.tsx';
import close from './slides/close.tsx';

export default defineDeck({
  title: 'Untitled deck',
  description: 'A fresh deck. Ask an agent to write it.',
  slides: [cover, idea, close],
});
