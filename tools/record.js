// Plays a scenario in the game and films it.
//   node tools/record.js 14      films demos/14.json, the idea with id 14 in journal.json
//   node tools/record.js start   films demos/start.json, which has its own "title"
// The video is written to videos/. Needs Chrome and ffmpeg.
//
// The format of a scenario is described in tools/demo.schema.json.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { withBrowser } = require('./browser');
const { FPS, playDemo } = require('./play-demo');

const ROOT = path.join(__dirname, '..');
const TIMEOUT = 300000;
const CARD = 1.5; // seconds

// Runs inside the page: a title card first, then the keys held and the pointer on top of the game.
function addOverlay(title, credit) {
  const layer = document.createElement('div');
  layer.style.cssText = `position:fixed;inset:0;z-index:2147483647;pointer-events:none;
    color:#fff;font:bold 32px sans-serif`;
  layer.innerHTML = `<div style="position:absolute;inset:0;background:#1a1c2ce6;padding:24px;box-sizing:border-box;
      display:flex;flex-direction:column;justify-content:center;text-align:center;gap:12px"></div>
    <div style="position:absolute;left:20px;bottom:20px;background:#1a1c2ce6;padding:12px 18px;border-radius:6px"></div>
    <div style="position:absolute;width:64px;height:64px;margin:-32px;border-radius:50%;
      border:4px solid #41a6f6;box-sizing:border-box"></div>`;
  const [card, keys, pointer] = layer.children;
  const line = (text, style) => Object.assign(card.appendChild(document.createElement('div')), {
    textContent: text, style,
  });
  line(title, 'font-size:40px');
  if (credit) line(credit, 'font-size:24px;font-weight:normal');
  keys.hidden = true;
  pointer.hidden = true;
  document.documentElement.append(layer);
  window.showOverlay = (held, point) => {
    card.style.display = 'none';
    keys.hidden = !held;
    keys.textContent = held;
    pointer.hidden = !point;
    if (point) Object.assign(pointer.style, { left: `${point.x}px`, top: `${point.y}px` });
  };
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

async function capture(send) {
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
  return Buffer.from(data, 'base64');
}

async function main() {
  const name = process.argv[2];
  if (!/^[\w-]+$/.test(name ?? '')) throw new Error('usage: node tools/record.js <idea id or scenario name>');
  const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'demos', `${name}.json`), 'utf8'));
  const file = path.join(ROOT, 'videos', `${name}.mp4`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const { title, credit } = describe(name, demo);
  const arrows = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
  const video = encoder(file);
  const { seconds, problems } = await withBrowser(path.join(ROOT, 'game'), TIMEOUT, (browser, origin) => playDemo(browser, origin, demo, {
    onReady: async (run, send) => {
      await run(`(${addOverlay})(${JSON.stringify(title)}, ${JSON.stringify(credit ?? '')})`);
      const card = await capture(send);
      for (let i = 0; i < CARD * FPS; i++) video.write(card);
    },
    onFrame: async ({ send, run, keys, point }) => {
      const held = keys.map((key) => arrows[key] ?? key).join(' + ');
      await run(`showOverlay(${JSON.stringify(held)}, ${JSON.stringify(point ?? null)})`);
      video.write(await capture(send));
    },
  })).catch(async (error) => {
    await video.end().catch(() => {});
    fs.rmSync(file, { force: true });
    throw error;
  });
  await video.end();
  const size = Math.ceil(fs.statSync(file).size / 1000);
  console.log(`${problems.length ? '✗' : '✓'} videos/${name}.mp4: ${(CARD + seconds).toFixed(1)} seconds, ${size} kB`);
  for (const problem of problems) console.error(`  ${problem}`);
  if (problems.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
