const SIZE = 48;
const SPEED = 400; // pixels per second

const k = kaplay({ global: false, background: [255, 255, 255] });
const cube = k.add([k.rect(SIZE, SIZE), k.pos(k.center()), k.anchor('center'), k.color(26, 28, 44)]);

k.onUpdate(() => {
  const direction = k.vec2(
    k.isKeyDown('right') - k.isKeyDown('left'),
    k.isKeyDown('down') - k.isKeyDown('up'),
  );
  if (direction.len() > 0) cube.move(direction.unit().scale(SPEED));
  else if (k.isMouseDown()) cube.moveTo(k.mousePos(), SPEED); // mouse or finger held down

  // Keep the cube on screen, even when the window shrinks.
  cube.pos.x = k.clamp(cube.pos.x, SIZE / 2, k.width() - SIZE / 2);
  cube.pos.y = k.clamp(cube.pos.y, SIZE / 2, k.height() - SIZE / 2);
});
