import { LabLive } from '../../tests/fixture/routes.ts';
import { View, h } from '../view/public.ts';

export default View.make(LabLive, () => h('p', 'the lab'));
