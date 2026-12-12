import { View } from '../../public.ts';
import { Ticker } from './ticker.ts';

export default View.make(Ticker, (self) => (
  <output data-ticker>{self.model.count}</output>
));
