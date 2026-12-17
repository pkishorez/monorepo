import { Ticker } from '../../tests/fixture/actors.ts';
import { drew } from '../../tests/fixture/seen.ts';
import { View, h } from '../view/public.ts';

export default View.make(Ticker, (self) => {
  drew(self);
  return h('output', self.model.count);
});
