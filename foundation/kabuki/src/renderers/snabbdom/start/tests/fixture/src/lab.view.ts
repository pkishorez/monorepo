import './lab.css';
import { View, h } from '../../../../view/public.ts';
import { LabLive } from './lab.ts';

export default View.make(LabLive, () => h('p.lab', 'the lab'));
