// Plays a scenario in the game, for tests and videos.
const { SCREENS, openGame, wait } = require('./browser');
const validate = require('./validate-demo');

const FPS = 30;
const TICKS = 2; // game frames per video frame
const TICK = 1000 / FPS / TICKS;
const PRESS = 0.15; // seconds
const LONGEST = 60; // seconds

// Runs inside the page, before the game. Time only moves when we ask, so every video is smooth
// and identical whatever the speed of the computer. Randomness always gives the same results.
function controlTime(draw) {
  const RealDate = Date;
  const start = RealDate.UTC(2027, 0, 1);
  const frames = new Map();
  const timers = new Map();
  let now = 0;
  let id = 0;
  let seed = 1;
  if (!draw) {
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
      for (const name of ['clear', 'drawArrays', 'drawElements']) prototype[name] = () => {};
    }
  }
  performance.now = () => now;
  window.Date = class extends RealDate {
    constructor(...args) { super(...(args.length ? args : [start + now])); }

    static now() { return start + now; }
  };
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };
  const add = (map, value) => { id += 1; map.set(id, value); return id; };
  window.requestAnimationFrame = (callback) => add(frames, callback);
  window.cancelAnimationFrame = (key) => { frames.delete(key); };
  const timer = (repeat) => (callback, delay = 0, ...args) => add(timers, {
    run: () => callback(...args), at: now + Math.max(1, delay), every: repeat && Math.max(1, delay),
  });
  window.setTimeout = timer(false);
  window.setInterval = timer(true);
  window.clearTimeout = (key) => { timers.delete(key); };
  window.clearInterval = window.clearTimeout;
  window.advanceTime = (ms) => {
    const target = now + ms;
    for (;;) {
      const [key, next] = [...timers].sort((a, b) => a[1].at - b[1].at)[0] ?? [];
      if (!next || next.at > target) break;
      now = Math.max(now, next.at);
      if (next.every) next.at += next.every;
      else timers.delete(key);
      next.run();
    }
    now = target;
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback(now);
  };
}

// Turns a step of the scenario into keys and positions to hold for a duration.
function plan({ action, keys, at, from = at, to = from, seconds }) {
  const point = (position) => position && [position.x, position.y];
  return { keys, from: point(from), to: point(to), duration: action === 'press' ? PRESS : seconds };
}

function input(send, { width, height, mobile }) {
  const key = (type, name) => send('Input.dispatchKeyEvent', {
    type, key: name === 'Space' ? ' ' : name, code: /^[a-z]$/i.test(name) ? `Key${name.toUpperCase()}` : name,
  });
  const pointer = async (phase, [x, y]) => {
    const point = { x: x * width, y: y * height };
    if (mobile) {
      const type = { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[phase];
      return send('Input.dispatchTouchEvent', { type, touchPoints: phase === 'up' ? [] : [point] });
    }
    if (phase === 'down') await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point }); // as a real mouse
    const type = { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[phase];
    return send('Input.dispatchMouseEvent', { type, ...point, button: 'left', buttons: 1, clickCount: 1 });
  };
  return { key, pointer };
}

// onReady(run, send) is called once the game is loaded, and onFrame(send, state) after each video frame.
// Without onFrame, nothing is drawn: the game runs the same way, about ten times faster.
async function playDemo(browser, origin, demo, { onReady, onFrame, prepare, onEnd } = {}) {
  const errors = validate(demo);
  if (errors.length) throw new Error(`invalid scenario\n  ${errors.join('\n  ')}`);
  const screen = SCREENS[demo.screen ?? 'desktop'];
  const steps = demo.steps.map(plan);
  const length = steps.reduce((total, { duration }) => total + duration, 0);
  if (length > LONGEST) throw new Error(`the scenario lasts ${length} seconds: ${LONGEST} at most`);

  const { send, problems, loaded, close } = await openGame(browser, origin, screen, async (command) => {
    const saved = demo.save ? `localStorage.setItem('iterate-dev', ${JSON.stringify(JSON.stringify(demo.save))});` : '';
    await command('Page.addScriptToEvaluateOnNewDocument', { source: `(${controlTime})(${Boolean(onFrame)});${saved}` });
    await prepare?.(command);
  });
  const run = async (expression) => {
    const { result, exceptionDetails: error } = await send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (error) throw new Error(error.exception?.description ?? error.text);
    return result.value;
  };
  await loaded();
  for (let i = 0; i < 30; i++) { // always the same number of frames, so that every run is identical
    await run(`advanceTime(${TICK})`);
    await wait(2);
  }
  await onReady?.(run, send);

  const { key, pointer } = input(send, screen);
  let count = 0;
  for (const { keys = [], from, to, duration } of steps) {
    const frames = Math.max(1, Math.round(duration * FPS));
    const moving = String(from) !== String(to);
    for (const name of keys) await key('keyDown', name);
    if (from) await pointer('down', from);
    if (!onFrame && !moving) {
      await run(`for (let i = 0; i < ${frames * TICKS}; i++) advanceTime(${TICK})`);
      count += frames;
    } else {
      for (let i = 1; i <= frames; i++) {
        const at = from?.map((value, axis) => value + (to[axis] - value) * (i / frames));
        if (moving) await pointer('move', at);
        await run(`for (let i = 0; i < ${TICKS}; i++) advanceTime(${TICK})`);
        const point = at && { x: at[0] * screen.width, y: at[1] * screen.height };
        await onFrame?.({ send, run, keys, point, seconds: count / FPS });
        count += 1;
      }
    }
    for (const name of keys) await key('keyUp', name);
    if (from) await pointer('up', to);
  }
  for (const condition of demo.expect ?? []) {
    const met = await run(`(async () => {
      const [{ k }, { save }] = await Promise.all([import('/engine/k.js'), import('/engine/save.js')]);
      return Boolean(${condition});
    })()`).catch((error) => { problems.add(`expect: ${error.message.split('\n')[0]}`); });
    if (!met) problems.add(`not true at the end: ${condition}`);
  }
  await onEnd?.(send);
  await close();
  return { seconds: count / FPS, problems: [...problems] };
}

module.exports = { FPS, playDemo };
