import { Locator, Scene } from '@kestack/kabuki/fake';
import { cloudUi, macbook } from '../../fakes/index.ts';
import { ConnectUi, ConnectUiView } from '../index.ts';

const scene = Scene.for(ConnectUi, { view: ConnectUiView });

const { text } = Locator;

export const scenes = [
  scene.opens('Connect is open', {
    about: 'Signed in as Ada, with one Computer and no App on it yet',
    see: [text(macbook.name)],
    expect: (_, world) => cloudUi.now(world).isReady,
  }),
];
