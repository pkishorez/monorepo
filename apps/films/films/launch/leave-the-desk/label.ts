import { word } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { plate } from '../heaven.ts';
import { model } from '../kit.ts';
import { lightPane } from './railway.ts';

/**
 * A pin on the map that names a computer. It is the only thing in the set
 * without a true size. `seen` fades it in, and its dot is green while the
 * computer is online.
 */
export const pin = (name: string, seen: (t: number) => number) =>
  model([2, 1.4, 0.1], (shop, group) => {
    const parts = [
      lightPane(
        shop,
        new THREE.PlaneGeometry(0.035, 0.8).translate(0, 0.4, 0),
        '#fbf3e4',
        seen,
      ),
      lightPane(
        shop,
        plate(2.1, 0.56, 0.28).translate(0, 1.08, 0.01),
        '#fbf3e4',
        seen,
      ),
      lightPane(
        shop,
        new THREE.CircleGeometry(0.075, 32).translate(-0.8, 1.08, 0.02),
        '#4f9a5f',
        seen,
      ),
    ];
    for (const { pane } of parts) group.add(pane);
    const text = word(shop, name, {
      tall: 0.4,
      fits: 1.4,
      colour: '#3a332e',
      strong: true,
    });
    text.position.set(0.13, 1.08, 0.03);
    group.add(text);
    return (t) => {
      for (const { show } of parts) show(t);
      text.visible = seen(t) > 0.01;
      shop.fade(text, seen(t));
    };
  });
