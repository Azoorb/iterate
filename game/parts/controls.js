import { k } from '../engine/k.js';

// Moves an object with the arrow keys, or towards the mouse or finger held down.
export function followPlayer(object) {
  const direction = k.vec2(
    k.isKeyDown('right') - k.isKeyDown('left'),
    k.isKeyDown('down') - k.isKeyDown('up'),
  );
  if (direction.len() > 0) object.move(direction.unit().scale(object.speed));
  else if (k.isMouseDown()) object.moveTo(k.mousePos(), object.speed);
}
