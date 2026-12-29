// The big picture of the game. The details of each part are in parts/.
import { k } from './engine/k.js';
import { followPlayer } from './parts/controls.js';
import { addCube } from './parts/cube.js';
import { keepOnScreen } from './parts/screen.js';

const cube = addCube();

k.onUpdate(() => {
  followPlayer(cube);
  keepOnScreen(cube);
});
