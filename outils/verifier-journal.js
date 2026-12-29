// Vérifie que chaque commit ajoute une entrée à journal.json.
//   node outils/verifier-journal.js              le commit en préparation (hook pre-commit)
//   node outils/verifier-journal.js --historique tous les commits déjà faits
const { execFileSync } = require('child_process');

const FILE = 'journal.json';
const TYPES = ['idee', 'correction', 'maintenance'];
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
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

function check(label, before, after) {
  let errors;
  try {
    errors = compare(read(before), read(after));
  } catch (error) {
    errors = [`journal illisible : ${error.message}`];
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
  ok = check('commit refusé', 'HEAD', '');
}
process.exitCode = ok ? 0 : 1;
