import { k } from '../engine/k.js';

// The cube, where everything started.
export function addCube() {
  return k.add([
    'cube',
    k.rect(48, 48),
    k.pos(k.center()),
    k.anchor('center'),
    k.color(26, 28, 44),
    { speed: 400 }, // pixels per second
  ]);
}
