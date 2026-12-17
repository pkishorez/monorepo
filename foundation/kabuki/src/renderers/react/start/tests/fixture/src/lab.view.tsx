import './lab.css';
import { View } from '../../../../view/index.ts';
import { LabLive } from './lab.ts';

export default View.make(LabLive, () => <p className="lab">the lab</p>);
