import './lab.css';
import { View } from '../../../../../react/index.ts';
import { LabLive } from './lab.ts';

export default View.make(LabLive, () => <p className="lab">the lab</p>);
