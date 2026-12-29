// Runs the unit tests, replays the video scenarios, and measures how much of the game they cover.
//   node tools/test.js           everything, fails under the minimum coverage
//   node tools/test.js --quick   unit tests, and the scenario of the idea being committed
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { withBrowser } = require('./browser');
const { playDemo } = require('./play-demo');

const ROOT = path.join(__dirname, '..');
const GAME = path.join(ROOT, 'game');
const MINIMUM = 80; // percent of lines
const PARALLEL = Math.max(1, Math.min(6, Math.floor(os.availableParallelism() / 2)));
const IGNORED = /^(vendor|lang)\/|^engine\/version\.js$/;
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

// Each script seen by Chrome or Node, with the ranges V8 did or did not run.
function runUnitTests(folder) {
  // Git sets variables during a commit that would confuse tests using their own repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
  const files = fs.readdirSync(path.join(ROOT, 'tests')).filter((name) => name.endsWith('.test.js'));
  return new Promise((resolve) => {
    const child = spawn('node', ['--test', ...files.map((name) => path.join('tests', name))], {
      cwd: ROOT, env: { ...env, NODE_V8_COVERAGE: folder },
    });
    let output = '';
    child.stdout.on('data', (data) => { output += data; });
    child.stderr.on('data', (data) => { output += data; });
    child.on('close', (code) => {
      const passed = output.match(/^\S+ pass (\d+)/m)?.[1] ?? 0;
      if (code) console.error(output);
      console.log(`${code ? '✗' : '✓'} unit tests: ${passed} passed`);
      const scripts = fs.readdirSync(folder)
        .flatMap((file) => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')).result)
        .filter(({ url }) => url.startsWith('file:'))
        .map(({ url, functions }) => ({ file: path.relative(GAME, new URL(url).pathname), functions }));
      resolve({ ok: !code, scripts });
    });
  });
}

async function replay(names) {
  const scripts = [];
  let ok = true;
  await withBrowser(GAME, 30000 + names.length * 5000, async (browser, origin) => {
    const waiting = [...names];
    const worker = async () => {
      while (waiting.length) {
        const name = waiting.shift();
        const { problems } = await playDemo(browser, origin, JSON.parse(read(`demos/${name}.json`)), {
          prepare: async (send) => {
            await send('Profiler.enable');
            await send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
          },
          onEnd: async (send) => {
            const { result } = await send('Profiler.takePreciseCoverage');
            for (const { url, functions } of result) {
              if (url.startsWith(`${origin}/`)) scripts.push({ file: url.slice(origin.length + 1), functions });
            }
          },
        }).catch((error) => ({ problems: [error.message] }));
        if (problems.length) {
          ok = false;
          console.error(`✗ demos/${name}.json`);
          for (const problem of problems) console.error(`  ${problem}`);
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
  });
  return { ok, scripts };
}

// A line is covered when at least one test ran some of it. Blank lines and comments do not count.
function measure(file, runs) {
  const source = read(`game/${file}`);
  const covered = new Uint8Array(source.length);
  for (const { functions } of runs) {
    const ran = new Uint8Array(source.length);
    const ranges = functions.flatMap((item) => item.ranges);
    ranges.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
    for (const { startOffset, endOffset, count } of ranges) ran.fill(count ? 1 : 0, startOffset, endOffset);
    ran.forEach((value, i) => { covered[i] |= value; });
  }
  const missed = [];
  let total = 0;
  let offset = 0;
  source.split('\n').forEach((line, i) => {
    const code = line.trim();
    if (/\w/.test(code) && !code.startsWith('//')) {
      total += 1;
      const start = offset + line.indexOf(code);
      if (!covered.subarray(start, start + code.length).includes(1)) missed.push(i + 1);
    }
    offset += line.length + 1;
  });
  return { file, total, missed };
}

function report(scripts) {
  const files = fs.readdirSync(GAME, { recursive: true }).map((file) => file.split(path.sep).join('/'))
    .filter((file) => file.endsWith('.js') && !IGNORED.test(file)).sort();
  const results = files.map((file) => measure(file, scripts.filter((script) => script.file === file)));
  const percent = (items) => {
    const total = items.reduce((sum, item) => sum + item.total, 0);
    const missed = items.reduce((sum, item) => sum + item.missed.length, 0);
    return total ? Math.floor((total - missed) / total * 100) : 100;
  };
  for (const result of results) {
    const lines = result.missed.length ? `, never run: ${result.missed.join(' ')}` : '';
    console.log(`  ${String(percent([result])).padStart(3)}% ${result.file}${lines}`);
  }
  const coverage = percent(results);
  console.log(`${coverage < MINIMUM ? '✗' : '✓'} coverage: ${coverage}% of lines (${MINIMUM}% at least)`);
  return coverage >= MINIMUM;
}

async function main() {
  const quick = process.argv.includes('--quick');
  const last = JSON.parse(read('journal.json')).at(-1);
  const all = fs.readdirSync(path.join(ROOT, 'demos')).map((file) => path.parse(file).name);
  const names = quick ? all.filter((name) => last.type === 'idea' && name === String(last.id)) : all;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'iterate-coverage-'));
  try {
    const start = Date.now();
    const [units, demos] = await Promise.all([
      runUnitTests(folder),
      names.length ? replay(names) : { ok: true, scripts: [] },
    ]);
    if (names.length) console.log(`${demos.ok ? '✓' : '✗'} scenarios: ${names.length} played`);
    const enough = quick || report([...units.scripts, ...demos.scripts]);
    console.log(`  ${((Date.now() - start) / 1000).toFixed(1)} seconds`);
    if (!units.ok || !demos.ok || !enough) process.exitCode = 1;
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`✗ ${error.message}`);
  process.exit(1);
});
