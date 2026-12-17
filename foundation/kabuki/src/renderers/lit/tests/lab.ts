import { html } from 'lit-html';
import { LabLive } from '../../tests/fixture/routes.ts';
import { View } from '../view/public.ts';

export default View.make(LabLive, () => html`<p>the lab</p>`);
