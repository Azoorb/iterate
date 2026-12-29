// Plays a scenario in the game and films it.
//   node tools/record.js 14      films demos/14.json, the idea with id 14 in journal.json
//   node tools/record.js start   films demos/start.json, which has its own "title"
// The video is written to videos/. Needs Chrome and ffmpeg.
//
// A scenario: { "screen": "desktop" or "phone", "save": { "coins": 3 }, "steps": [...] }
// Steps, with durations in seconds and positions from 0 to 1 (left to right, top to bottom):
//   "wait 1"                      nothing happens
//   "hold ArrowRight 1.5"         holds a key, or several: "hold ArrowRight+ArrowUp 1"
//   "press Space"                 a quick press
//   "point 0.2 0.8 1"             holds the mouse or finger at a position
//   "drag 0.2 0.8 0.9 0.1 1.5"    same, while moving to a second position
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { SCREENS, openGame, wait, withBrowser } = require('./browser');

const ROOT = path.join(__dirname, '..');
const FPS = 30;
const TICKS = 2; // game frames per video frame
const PRESS = 0.15;
const LONGEST = 60; // seconds
const TIMEOUT = 300000;

// Runs inside the page, before the game. Time only moves when we ask, so every video is smooth
// and identical whatever the speed of the computer. Randomness always gives the same results.
function controlTime() {
  const RealDate = Date;
  const start = RealDate.UTC(2027, 0, 1);
  const frames = new Map();
  const timers = new Map();
  let now = 0;
  let id = 0;
  let seed = 1;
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

// Runs inside the page: shows the title, the keys held and the pointer on top of the game.
function addOverlay(title, credit) {
  const layer = document.createElement('div');
  layer.style.cssText = `position:fixed;inset:0;z-index:2147483647;pointer-events:none;
    color:#fff;font:bold 20px sans-serif`;
  const box = 'position:absolute;background:#1a1c2ce6;padding:12px 18px;border-radius:6px;';
  layer.innerHTML = `<div style="${box}left:20px;top:20px;max-width:calc(100% - 76px)"></div>
    <div style="${box}left:20px;bottom:20px;font-size:32px"></div>
    <div style="position:absolute;width:44px;height:44px;margin:-22px;border-radius:50%;
      background:#41a6f666;border:3px solid #3b5dc9;box-sizing:border-box"></div>`;
  const [caption, keys, pointer] = layer.children;
  const line = (text, style) => Object.assign(caption.appendChild(document.createElement('div')), {
    textContent: text, style,
  });
  line(title, 'font-size:26px');
  if (credit) line(credit, 'font-weight:normal;margin-top:4px');
  document.documentElement.append(layer);
  window.showOverlay = (time, held, point) => {
    caption.style.opacity = Math.min(1, Math.max(0, (3.5 - time) / 0.4));
    keys.hidden = !held;
    keys.textContent = held;
    pointer.hidden = !point;
    if (point) Object.assign(pointer.style, { left: `${point.x}px`, top: `${point.y}px` });
  };
}

function parse(step) {
  const [action, ...args] = step.trim().split(/\s+/);
  const numbers = (list) => {
    const values = list.map(Number);
    if (values.some((value) => !(value >= 0))) throw new Error(`invalid step: ${step}`);
    return values;
  };
  const expected = { wait: 1, hold: 2, press: 1, point: 3, drag: 5 }[action];
  if (args.length !== expected) throw new Error(`invalid step: ${step}`);
  if (action === 'wait') return { duration: numbers(args)[0] };
  if (action === 'hold') return { keys: args[0].split('+'), duration: numbers([args[1]])[0] };
  if (action === 'press') return { keys: args[0].split('+'), duration: PRESS };
  const values = numbers(args);
  const from = values.slice(0, 2);
  return { from, to: action === 'drag' ? values.slice(2, 4) : from, duration: values.at(-1) };
}

function describe(name, demo) {
  if (!/^\d+$/.test(name)) return { title: demo.title ?? name, credit: demo.credit };
  const journal = JSON.parse(fs.readFileSync(path.join(ROOT, 'journal.json'), 'utf8'));
  const entry = journal.find(({ id }) => id === Number(name));
  if (!entry) throw new Error(`no entry ${name} in journal.json`);
  return { title: entry.title, credit: entry.author && entry.author !== 'anonymous' ? `Idea by ${entry.author}` : '' };
}

function encoder(file) {
  const ffmpeg = spawn('ffmpeg', [
    '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => {
    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => (code ? reject(new Error(`ffmpeg failed (${code})`)) : resolve()));
  });
  done.catch(() => {});
  ffmpeg.stdin.on('error', () => {});
  return { write: (image) => ffmpeg.stdin.write(image), end: () => { ffmpeg.stdin.end(); return done; } };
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

async function record(browser, origin, demo, { title, credit }, file) {
  const screen = SCREENS[demo.screen ?? 'desktop'];
  if (!screen) throw new Error(`unknown screen: ${demo.screen}`);
  const steps = demo.steps.map(parse);
  const length = steps.reduce((total, { duration }) => total + duration, 0);
  if (length > LONGEST) throw new Error(`the scenario lasts ${length} seconds: ${LONGEST} at most`);

  const { send, problems } = await openGame(browser, origin, screen, async (prepare) => {
    const saved = demo.save ? `localStorage.setItem('iterate-dev', ${JSON.stringify(JSON.stringify(demo.save))});` : '';
    await prepare('Page.addScriptToEvaluateOnNewDocument', { source: `(${controlTime})();${saved}` });
  });
  const run = async (expression) => {
    const { exceptionDetails: error } = await send('Runtime.evaluate', { expression, awaitPromise: true });
    if (error) throw new Error(error.exception?.description ?? error.text);
  };
  const tick = 1000 / FPS / TICKS;
  await wait(500);
  for (let i = 0; i < 30; i++) { // lets the game load its files
    await run(`advanceTime(${tick})`);
    await wait(20);
  }
  await run(`(${addOverlay})(${JSON.stringify(title)}, ${JSON.stringify(credit ?? '')})`);

  const video = encoder(file);
  const { key, pointer } = input(send, screen);
  let count = 0;
  for (const { keys, from, to, duration } of steps) {
    for (const name of keys ?? []) await key('keyDown', name);
    if (from) await pointer('down', from);
    const total = Math.max(1, Math.round(duration * FPS));
    for (let i = 1; i <= total; i++) {
      const at = from && from.map((value, axis) => value + (to[axis] - value) * (i / total));
      if (from && from !== to) await pointer('move', at);
      const point = at && { x: at[0] * screen.width, y: at[1] * screen.height };
      const held = (keys ?? []).join(' + ').replace(/Arrow(\w+)/g, (_, side) => (
        { Left: '←', Right: '→', Up: '↑', Down: '↓' }[side]));
      await run(`for (let i = 0; i < ${TICKS}; i++) advanceTime(${tick});
        showOverlay(${count / FPS}, ${JSON.stringify(held)}, ${JSON.stringify(point ?? null)})`);
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      video.write(Buffer.from(data, 'base64'));
      count += 1;
    }
    for (const name of keys ?? []) await key('keyUp', name);
    if (from) await pointer('up', to);
  }
  await video.end();
  return { seconds: count / FPS, problems: [...problems] };
}

async function main() {
  const name = process.argv[2];
  if (!/^[\w-]+$/.test(name ?? '')) throw new Error('usage: node tools/record.js <idea id or scenario name>');
  const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'demos', `${name}.json`), 'utf8'));
  const file = path.join(ROOT, 'videos', `${name}.mp4`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const { seconds, problems } = await withBrowser(ROOT, TIMEOUT, (browser, origin) => (
    record(browser, origin, demo, describe(name, demo), file)
  ));
  const size = Math.ceil(fs.statSync(file).size / 1000);
  console.log(`${problems.length ? '✗' : '✓'} videos/${name}.mp4: ${seconds.toFixed(1)} seconds, ${size} kB`);
  for (const problem of problems) console.error(`  ${problem}`);
  if (problems.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
