const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const CHECK = path.join(__dirname, '..', 'tools', 'check-journal.js');
const DEMO = { steps: [{ action: 'wait', seconds: 1 }] };
const IDEA = { date: '2027-01-05', type: 'idea', title: 'A cat', author: 'u/test', votes: 3, url: 'https://example.com' };
const lines = (count, text = 'x') => Array.from({ length: count }, (_, i) => `${text}${i};\n\n`).join('');

// A small repository with one commit, 150 lines of code and a protected file.
function repository(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'iterate-journal-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: folder });
  const write = (name, content) => {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), typeof content === 'string' ? content : JSON.stringify(content));
  };
  const first = { id: 1, date: '2027-01-01', type: 'maintenance', title: 'Start' };
  git('init', '-q');
  write('journal.json', [first]);
  write('game/old.js', lines(150));
  write('game/engine/save.js', 'save;\n');
  git('add', '-A');
  git('commit', '-qm', 'start');
  return (files, ...entries) => {
    write('journal.json', [first, ...entries]);
    for (const [name, content] of Object.entries(files)) {
      if (content === null) fs.rmSync(path.join(folder, name));
      else write(name, content);
    }
    git('add', '-A');
    const { status, stderr } = spawnSync('node', [CHECK], { cwd: folder, encoding: 'utf8' });
    return status === 0 ? 'accepted' : stderr;
  };
}

const cases = [
  ['a valid idea', { 'game/new.js': lines(100) }, {}, /accepted/],
  ['101 lines', { 'game/new.js': lines(101) }, {}, /101 lines added/],
  ['lines spread over several files', { 'game/a.js': lines(60), 'b.css': lines(41) }, {}, /101 lines added/],
  ['deleting everything', { 'game/old.js': null }, {}, /150 lines removed/],
  ['crammed lines', { 'game/new.js': 'x'.repeat(121) }, {}, /longer than 120/],
  ['a protected file', { 'game/engine/save.js': 'hacked;\n' }, {}, /protected file changed: game\/engine\/save.js/],
  ['free files', { 'game/lang/fr.js': lines(300), 'tests/a.test.js': lines(300), 'art/a.py': lines(300) }, {}, /accepted/],
  ['English texts', { 'game/lang/en.js': lines(101) }, {}, /101 lines added/],
  ['a missing scenario', { 'demos/2.json': null }, {}, /demos\/2.json is missing/],
  ['an invalid scenario', { 'demos/2.json': { steps: [] } }, {}, /must not be empty/],
  ['a missing author', {}, { author: '' }, /"author" is required/],
  ['a wrong id', {}, { id: 7 }, /"id" must be 2/],
  ['a wrong date', {}, { date: '2027-13-45' }, /"date" must be/],
  ['a large fix', { 'game/new.js': lines(300) }, { type: 'fix' }, /accepted/],
];

for (const [name, files, entry, expected] of cases) {
  test(`idea with ${name}`, (t) => {
    const commit = repository(t);
    const demo = files['demos/2.json'] === null ? {} : { 'demos/2.json': DEMO };
    const { 'demos/2.json': scenario, ...rest } = files;
    assert.match(commit({ ...demo, ...rest, ...(scenario ? { 'demos/2.json': scenario } : {}) }, { id: 2, ...IDEA, ...entry }), expected);
  });
}

test('needs exactly one new entry', (t) => {
  const commit = repository(t);
  assert.match(commit({ 'game/new.js': 'x;\n' }), /no new entry/);
  const fix = { ...IDEA, type: 'fix' };
  assert.match(commit({}, { id: 2, ...fix }, { id: 3, ...fix }), /2 entries added/);
});
