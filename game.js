const SIZE = 48;
const SPEED = 400; // pixels par seconde

const k = kaplay({ global: false, background: [255, 255, 255] });
const cube = k.add([k.rect(SIZE, SIZE), k.pos(k.center()), k.anchor('center'), k.color(26, 28, 44)]);

k.onUpdate(() => {
  const direction = k.vec2(
    k.isKeyDown('right') - k.isKeyDown('left'),
    k.isKeyDown('down') - k.isKeyDown('up'),
  );
  if (direction.len() > 0) cube.move(direction.unit().scale(SPEED));
  else if (k.isMouseDown()) cube.moveTo(k.mousePos(), SPEED); // souris ou doigt maintenu

  // Le cube reste dans l'écran, même si la fenêtre rétrécit.
  cube.pos.x = k.clamp(cube.pos.x, SIZE / 2, k.width() - SIZE / 2);
  cube.pos.y = k.clamp(cube.pos.y, SIZE / 2, k.height() - SIZE / 2);
});
