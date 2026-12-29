// Vérifie que chaque commit ajoute une entrée à journal.json,
// et qu'une idée tient en moins de 100 lignes.
//   node outils/verifier-journal.js              le commit en préparation (hook pre-commit)
//   node outils/verifier-journal.js --historique tous les commits déjà faits
const { execFileSync } = require('child_process');

const FILE = 'journal.json';
const LIMIT = 100;
const MAX_WIDTH = 120; // au-delà, ce sont des lignes entassées
const TYPES = ['idee', 'correction', 'maintenance'];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const isText = (value) => typeof value === 'string' && value.trim() !== '';

// Contenu du journal dans une révision ('' désigne ce qui est indexé), ou null s'il n'existe pas.
function read(revision) {
  let text;
  try {
    text = git('show', `${revision}:${FILE}`);
  } catch {
    return null;
  }
  const entries = JSON.parse(text);
  if (!Array.isArray(entries)) throw new Error('le journal doit être une liste');
  return entries;
}

function checkEntry(entry, id) {
  const errors = [];
  if (entry?.id !== id) errors.push(`"id" doit valoir ${id}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry?.date) || isNaN(Date.parse(entry.date))) errors.push('"date" doit être au format AAAA-MM-JJ');
  if (!TYPES.includes(entry?.type)) errors.push(`"type" doit être : ${TYPES.join(', ')}`);
  if (!isText(entry?.title)) errors.push('"title" est obligatoire');
  if (entry?.type === 'idee') {
    if (!isText(entry.author)) errors.push('"author" est obligatoire pour une idée');
    if (!Number.isInteger(entry.votes)) errors.push('"votes" doit être un nombre entier pour une idée');
    if (!/^https:\/\//.test(entry.url)) errors.push('"url" (lien du commentaire) est obligatoire pour une idée');
  }
  return errors.map((error) => `entrée ${id} : ${error}`);
}

function compare(before, after) {
  if (!after) return [`${FILE} est absent`];
  const old = before ?? [];
  if (old.some((entry, i) => JSON.stringify(entry) !== JSON.stringify(after[i]))) {
    return ['une ancienne entrée a été modifiée ou supprimée : on ne fait qu\'ajouter à la fin'];
  }
  const added = after.length - old.length;
  if (added === 0) return ['aucune nouvelle entrée ajoutée'];
  if (before && added > 1) return [`${added} entrées ajoutées : une seule par commit`];
  return after.slice(old.length).flatMap((entry, i) => checkEntry(entry, old.length + i + 1));
}

// Lignes ajoutées ou modifiées, hors lignes vides, dans le code du jeu.
function addedLines(range) {
  const diff = git('diff', '--no-color', '--no-ext-diff', '-M', '-U0', ...range, '--',
    '*.html', '*.css', '*.js', '*.mjs', ':!vendor', ':!outils');
  const lines = [];
  let inHunk = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git')) inHunk = false;
    else if (line.startsWith('@@')) inHunk = true;
    else if (inHunk && line.startsWith('+') && line.slice(1).trim()) lines.push(line.slice(1));
  }
  return lines;
}

function checkSize(label, range) {
  const errors = [];
  const lines = addedLines(range);
  if (lines.length >= LIMIT) errors.push(`${lines.length} lignes de code : une idée doit en faire moins de ${LIMIT}`);
  const wide = lines.filter((line) => line.length > MAX_WIDTH).length;
  if (wide) errors.push(`${wide} ligne(s) de plus de ${MAX_WIDTH} caractères`);
  if (git('diff', '--name-only', ...range, '--', 'vendor')) errors.push('une idée ne peut pas toucher à vendor/');
  if (!errors.length) console.log(`✓ ${label} : ${lines.length} lignes de code sur ${LIMIT - 1} possibles`);
  return errors;
}

function check(label, before, after) {
  let errors;
  try {
    const entries = read(after);
    errors = compare(read(before), entries);
    const range = after ? [before, after] : ['--cached', before];
    if (!errors.length && entries.at(-1).type === 'idee') errors = checkSize(label, range);
  } catch (error) {
    errors = [`contrôle impossible : ${error.message}`];
  }
  for (const error of errors) console.error(`✗ ${label} : ${error}`);
  return errors.length === 0;
}

let ok;
if (process.argv.includes('--historique')) {
  // Le contrôle commence au commit qui a créé le journal.
  const commits = git('rev-list', '--reverse', '--no-merges', 'HEAD').trim().split('\n');
  const start = commits.findIndex((commit) => {
    try { return read(commit) !== null; } catch { return true; }
  });
  const checked = start < 0 ? [] : commits.slice(start);
  ok = checked.length > 0 && checked.map((commit) => check(commit.slice(0, 7), `${commit}^`, commit)).every(Boolean);
  console.log(`${checked.length} commit(s) contrôlé(s)`);
} else {
  ok = check('ce commit', 'HEAD', '');
}
process.exitCode = ok ? 0 : 1;
