import { k } from '../engine/k.js';

// Keeps a centered object fully visible, even when the window shrinks.
export function keepOnScreen(object) {
  object.pos.x = k.clamp(object.pos.x, object.width / 2, k.width() - object.width / 2);
  object.pos.y = k.clamp(object.pos.y, object.height / 2, k.height() - object.height / 2);
}
