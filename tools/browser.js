// Runs the game in a real Chrome, for the tools that play it automatically.
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const CHROME = process.env.CHROME ?? 'google-chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const SCREENS = {
  desktop: { width: 1280, height: 720, mobile: false, deviceScaleFactor: 1 },
  phone: { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 },
};
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function serve(root, port = 0) {
  const server = http.createServer((request, response) => {
    const name = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.join(root, name.endsWith('/') ? `${name}index.html` : name);
    if (name === '/favicon.ico') return response.writeHead(204).end();
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    return fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function launch(profile) {
  const chrome = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
    '--mute-audio', '--lang=en-US', '--accept-lang=en-US', '--enable-unsafe-swiftshader', 'about:blank',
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

// Opens the game in its own page and collects everything that goes wrong.
// prepare(send) runs just before the game loads.
async function openGame(browser, origin, screen, prepare = async () => {}) {
  const problems = new Set();
  const { browserContextId } = await browser.send('Target.createBrowserContext');
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  let loaded = false;
  let complete = false;
  const requests = new Set();

  browser.listen(({ method, params, sessionId: source }) => {
    if (source !== sessionId) return;
    if (method === 'Page.loadEventFired') complete = true;
    if (method === 'Network.requestWillBeSent') requests.add(params.requestId);
    if (/^Network.loading(Finished|Failed)$/.test(method)) requests.delete(params.requestId);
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
      if (loaded) problems.add(`the page navigated away: ${params.frame.url}`);
      loaded = true;
    }
  });

  await Promise.all(['Runtime.enable', 'Network.enable'].map((method) => send(method)));
  await send('Emulation.setDeviceMetricsOverride', screen);
  await send('Emulation.setTouchEmulationEnabled', { enabled: screen.mobile });
  await send('Page.enable');
  await prepare(send);
  await send('Page.navigate', { url: `${origin}/` });
  return {
    send,
    problems,
    close: () => browser.send('Target.disposeBrowserContext', { browserContextId }),
    // Resolves once the page and its files have been quiet for a moment.
    async loaded() {
      const end = Date.now() + 10000;
      for (let quiet = 0; quiet < 5; quiet = complete && !requests.size ? quiet + 1 : 0) {
        if (Date.now() > end) throw new Error('the game did not finish loading');
        await wait(10);
      }
    },
  };
}

// Serves a folder, starts Chrome, calls action(browser, origin), then cleans everything up.
async function withBrowser(root, limit, action) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'iterate-browser-'));
  const server = await serve(root);
  const { chrome, address } = launch(profile);
  const closed = new Promise((resolve) => { chrome.once('close', resolve); });
  let browser;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('no answer: the game probably froze the browser')), limit);
  });
  try {
    browser = await Promise.race([address.then(connect), timeout]);
    return await Promise.race([action(browser, `http://127.0.0.1:${server.address().port}`), timeout]);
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

module.exports = { SCREENS, openGame, serve, wait, withBrowser };
