/* @jsxImportSource preact */
import { Ticker } from '../../tests/fixture/actors.ts';
import { drew } from '../../tests/fixture/seen.ts';
import { View } from '../view/public.ts';

export default View.make(Ticker, (self) => {
  drew(self);
  return <output>{self.model.count}</output>;
});
