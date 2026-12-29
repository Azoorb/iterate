// Opens the game in a real browser, plays at random, and fails if anything breaks.
//   node tools/smoke-test.js [folder]   (default: the repository)
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(process.argv[2] ?? path.join(__dirname, '..'));
const CHROME = process.env.CHROME ?? 'google-chrome';
const PLAY_TIME = 4000;
const TIMEOUT = 25000;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const SCREENS = [
  { name: 'desktop', width: 1280, height: 720, mobile: false },
  { name: 'phone', width: 390, height: 844, mobile: true },
];
const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'a', 'e'];
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function serve() {
  const server = http.createServer((request, response) => {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.join(ROOT, name.endsWith('/') ? `${name}index.html` : name);
    if (name === '/favicon.ico') return response.writeHead(204).end();
    if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file)) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    return fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve(server)); });
}

function launch(profile) {
  const chrome = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
    '--mute-audio', '--enable-unsafe-swiftshader', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = new Promise((resolve, reject) => {
    let log = '';
    chrome.stderr.on('data', (chunk) => {
      log += chunk;
      const found = log.match(/DevTools listening on (ws:\S+)/);
      if (found) resolve(found[1]);
    });
    chrome.on('error', reject);
    chrome.on('exit', () => reject(new Error(`browser did not start\n${log}`)));
  });
  return { chrome, address };
}

// Minimal DevTools protocol client.
async function connect(address) {
  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map();
  const listeners = [];
  let id = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) return listeners.forEach((listener) => listener(message));
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    return message.error ? reject(new Error(message.error.message)) : resolve(message.result);
  };
  return {
    listen: (listener) => listeners.push(listener),
    send: (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
      id += 1;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    }),
  };
}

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

async function test(browser, origin, screen) {
  const problems = new Set();
  const { browserContextId } = await browser.send('Target.createBrowserContext');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  let leaving = false;

  browser.listen(({ method, params, sessionId: source }) => {
    if (source !== sessionId) return;
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails;
      problems.add(`error: ${(exception?.description ?? text).split('\n')[0]}`);
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      problems.add(`console error: ${params.args.map((arg) => arg.value ?? arg.description).join(' ')}`);
    }
    if (method === 'Network.requestWillBeSent' && !/^(data|blob):/.test(params.request.url)
      && !params.request.url.startsWith(`${origin}/`)) problems.add(`external request: ${params.request.url}`);
    if (method === 'Network.responseReceived' && params.response.status >= 400) {
      problems.add(`missing file: ${params.response.url}`);
    }
    if (method === 'Page.javascriptDialogOpening') {
      problems.add(`blocking dialog: ${params.message}`);
      send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    }
    if (method === 'Page.frameNavigated' && !params.frame.parentId) {
      if (leaving) problems.add(`the page navigated away: ${params.frame.url}`);
      leaving = true;
    }
  });

  await Promise.all(['Runtime.enable', 'Network.enable'].map((method) => send(method)));
  await send('Emulation.setDeviceMetricsOverride', { ...screen, name: undefined, deviceScaleFactor: 1 });
  await send('Emulation.setTouchEmulationEnabled', { enabled: screen.mobile });
  await send('Page.enable');
  await send('Page.navigate', { url: `${origin}/` });
  await wait(1500);
  await play(send, screen);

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
  return { screen: screen.name, frames: result.value.frames, problems: [...problems] };
}

async function main() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'iterate-smoke-'));
  const server = await serve();
  const { chrome, address } = launch(profile);
  const closed = new Promise((resolve) => { chrome.once('close', resolve); });
  let browser;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('no answer: the game probably froze the browser')), TIMEOUT);
  });
  try {
    browser = await Promise.race([address.then(connect), timeout]);
    const origin = `http://127.0.0.1:${server.address().port}`;
    const tests = Promise.all(SCREENS.map((screen) => test(browser, origin, screen)));
    for (const { screen, frames, problems } of await Promise.race([tests, timeout])) {
      console.log(`${problems.length ? '✗' : '✓'} ${screen}: ${frames} frames per second`);
      for (const problem of problems) console.error(`  ${problem}`);
      if (problems.length) process.exitCode = 1;
    }
  } finally {
    clearTimeout(timer);
    browser?.send('Browser.close').catch(() => {});
    const kill = setTimeout(() => chrome.kill('SIGKILL'), browser ? 3000 : 0);
    await closed;
    clearTimeout(kill);
    server.closeAllConnections();
    server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

main().catch((error) => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
