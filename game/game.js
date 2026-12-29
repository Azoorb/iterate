// The big picture of the game. The details of each part are in parts/.
const k = kaplay({ global: false, background: [255, 255, 255] });
const cube = addCube();

k.onUpdate(() => {
  followPlayer(cube);
  keepOnScreen(cube);
});
