// Checks that every commit adds one entry to journal.json,
// and that an idea adds at most 100 lines, removes at most 100, and comes with its video scenario.
//   node tools/check-journal.js            the commit being made (pre-commit hook)
//   node tools/check-journal.js --history  every commit already made
const { execFileSync } = require('child_process');
const validateDemo = require('./validate-demo');

const FILE = 'journal.json';
const LIMIT = 100;
const MAX_WIDTH = 120; // anything longer is several lines crammed into one
const PROTECTED = [
  'vendor', '.githooks', '.github', 'tools/check-journal.js', 'tools/build-site.sh', 'tools/release-notes.js',
  'tools/smoke-test.js', 'tools/browser.js', 'tools/record.js', 'tools/validate-demo.js',
  'tools/demo.schema.json',
  'save.js', 'version.js', 'LICENSE', 'selection.js', 'CLAUDE.md', 'docs',
];
const TYPES = ['idea', 'fix', 'maintenance'];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const isText = (value) => typeof value === 'string' && value.trim() !== '';

// Journal content at a revision ('' means the index), or null if there is none.
function read(revision) {
  let text;
  try {
    text = git('show', `${revision}:${FILE}`);
  } catch {
    return null;
  }
  const entries = JSON.parse(text);
  if (!Array.isArray(entries)) throw new Error('the journal must be a list');
  return entries;
}

function checkEntry(entry, id) {
  const errors = [];
  if (entry?.id !== id) errors.push(`"id" must be ${id}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry?.date) || isNaN(Date.parse(entry.date))) errors.push('"date" must be formatted as YYYY-MM-DD');
  if (!TYPES.includes(entry?.type)) errors.push(`"type" must be one of: ${TYPES.join(', ')}`);
  if (!isText(entry?.title)) errors.push('"title" is required');
  if (entry?.type === 'idea') {
    if (!isText(entry.author)) errors.push('"author" is required for an idea');
    if (!Number.isInteger(entry.votes)) errors.push('"votes" must be an integer for an idea');
    if (!/^https:\/\//.test(entry.url)) errors.push('"url" (link to the comment) is required for an idea');
  }
  return errors.map((error) => `entry ${id}: ${error}`);
}

function compare(before, after) {
  if (!after) return [`${FILE} is missing`];
  const old = before ?? [];
  if (old.some((entry, i) => JSON.stringify(entry) !== JSON.stringify(after[i]))) {
    return ['an old entry was changed or removed: only append at the end'];
  }
  const added = after.length - old.length;
  if (added === 0) return ['no new entry added'];
  if (before && added > 1) return [`${added} entries added: only one per commit`];
  return after.slice(old.length).flatMap((entry, i) => checkEntry(entry, old.length + i + 1));
}

// Added and removed lines in the game code, blank lines excluded. Translations are free, English texts are not.
// A modified line counts as both.
function changedLines(range) {
  const translations = git('ls-files', 'lang').split('\n').filter((file) => file && file !== 'lang/en.js');
  const diff = git('diff', '--no-color', '--no-ext-diff', '-M', '-U0', ...range, '--',
    '*.html', '*.css', '*.js', '*.mjs', ':!vendor', ':!tools', ...translations.map((file) => `:!${file}`));
  const added = [];
  const removed = [];
  let inHunk = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git')) inHunk = false;
    else if (line.startsWith('@@')) inHunk = true;
    else if (inHunk && line.slice(1).trim()) {
      if (line.startsWith('+')) added.push(line.slice(1));
      if (line.startsWith('-')) removed.push(line.slice(1));
    }
  }
  return { added, removed };
}

function checkSize(label, range) {
  const errors = [];
  const { added, removed } = changedLines(range);
  if (added.length > LIMIT) errors.push(`${added.length} lines added: an idea adds at most ${LIMIT}`);
  if (removed.length > LIMIT) errors.push(`${removed.length} lines removed: an idea removes at most ${LIMIT}`);
  const wide = added.filter((line) => line.length > MAX_WIDTH).length;
  if (wide) errors.push(`${wide} line(s) longer than ${MAX_WIDTH} characters`);
  const touched = git('diff', '--name-only', '--no-renames', ...range, '--', ...PROTECTED).trim();
  if (touched) errors.push(`protected file changed: ${touched.split('\n').join(', ')}`);
  if (!errors.length) console.log(`✓ ${label}: ${added.length} lines added, ${removed.length} removed (at most ${LIMIT} each)`);
  return errors;
}

// Each idea has its own scenario file. Its content is only checked when the idea is committed:
// if the format changes later, old scenarios must not block new versions.
function checkDemo(id, revision) {
  const file = `demos/${id}.json`;
  let text;
  try {
    text = git('show', `${revision}:${file}`);
  } catch {
    return [`${file} is missing: every idea needs its video scenario`];
  }
  if (revision) return [];
  try {
    return validateDemo(JSON.parse(text)).map((error) => `${file}: ${error}`);
  } catch (error) {
    return [`${file} is not valid JSON: ${error.message}`];
  }
}

function check(label, before, after) {
  let errors;
  try {
    const entries = read(after);
    errors = compare(read(before), entries);
    const range = after ? [before, after] : ['--cached', before];
    if (!errors.length && entries.at(-1).type === 'idea') {
      errors = [...checkDemo(entries.at(-1).id, after), ...checkSize(label, range)];
    }
  } catch (error) {
    errors = [`check failed: ${error.message}`];
  }
  for (const error of errors) console.error(`✗ ${label}: ${error}`);
  return errors.length === 0;
}

let ok;
if (process.argv.includes('--history')) {
  // Start at the commit that created the journal.
  const commits = git('rev-list', '--reverse', '--no-merges', 'HEAD').trim().split('\n');
  const start = commits.findIndex((commit) => {
    try { return read(commit) !== null; } catch { return true; }
  });
  const checked = start < 0 ? [] : commits.slice(start);
  ok = checked.length > 0 && checked.map((commit) => check(commit.slice(0, 7), `${commit}^`, commit)).every(Boolean);
  console.log(`${checked.length} commit(s) checked`);
} else {
  ok = check('this commit', 'HEAD', '');
}
process.exitCode = ok ? 0 : 1;
