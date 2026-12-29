// Opens the game in a real browser, plays at random, and fails if anything breaks.
//   node tools/smoke-test.js [folder]   (default: the repository)
const path = require('path');
const { SCREENS, openGame, wait, withBrowser } = require('./browser');

const ROOT = path.resolve(process.argv[2] ?? path.join(__dirname, '..'));
const PLAY_TIME = 4000;
const TIMEOUT = 25000;
const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'a', 'e'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

async function play(send, { width, height, mobile }) {
  const end = Date.now() + PLAY_TIME;
  while (Date.now() < end) {
    const point = { x: Math.random() * width, y: Math.random() * height };
    if (mobile) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await wait(80);
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      const key = pick(KEYS);
      const button = { ...point, button: 'left', clickCount: 1 };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key === ' ' ? 'Space' : key });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...button });
      await wait(80);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...button });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key === ' ' ? 'Space' : key });
    }
  }
}

async function test(browser, origin, name) {
  const { send, problems } = await openGame(browser, origin, SCREENS[name]);
  await wait(1500);
  await play(send, SCREENS[name]);

  const { result } = await send('Runtime.evaluate', {
    awaitPromise: true,
    returnByValue: true,
    expression: `new Promise((resolve) => {
      let frames = 0;
      const count = () => { frames += 1; requestAnimationFrame(count); };
      requestAnimationFrame(count);
      setTimeout(() => resolve({ frames, empty: !document.body.children.length }), 1000);
    })`,
  });
  if (result.value.frames < 5) problems.add(`frozen: ${result.value.frames} frames in one second`);
  if (result.value.empty) problems.add('the page is empty');
  return { screen: name, frames: result.value.frames, problems: [...problems] };
}

async function main() {
  const results = await withBrowser(ROOT, TIMEOUT, (browser, origin) => (
    Promise.all(Object.keys(SCREENS).map((name) => test(browser, origin, name)))
  ));
  for (const { screen, frames, problems } of results) {
    console.log(`${problems.length ? '✗' : '✓'} ${screen}: ${frames} frames per second`);
    for (const problem of problems) console.error(`  ${problem}`);
    if (problems.length) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
