// Écrit les notes d'une version à partir de journal.json, en Markdown.
//   node outils/notes-version.js v0.2.0
const { execFileSync } = require('child_process');

const SITE = 'https://azoorb.github.io/iterate';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const escape = (text) => text.replace(/[\\`*_[\]<>#|]/g, '\\$&').replace(/@/g, '@\u200b');

function journal(tag) {
  return tag ? JSON.parse(git('show', `${tag}:journal.json`)) : [];
}

const tag = process.argv[2];
const tags = git('tag', '--list', 'v[0-9]*.[0-9]*.[0-9]*', '--sort=version:refname').trim().split('\n');
const position = tags.indexOf(tag);
if (position < 0) throw new Error(`étiquette inconnue : ${tag}`);

const entries = journal(tag).slice(journal(tags[position - 1]).length);
const ideas = entries.filter((entry) => entry.type === 'idee').sort((a, b) => b.votes - a.votes);
const fixes = entries.filter((entry) => entry.type === 'correction');

const notes = [`**[▶ Play ${tag}](${SITE}/${tag}/)**`];
if (position === 0) notes.push('The starting point: a cube that moves. Everything after this comes from players.');
if (ideas.length) {
  notes.push('## Ideas added', ideas.map((idea) => (
    `- [${escape(idea.title)}](${idea.url}) by ${escape(idea.author)} (${idea.votes} votes)`
  )).join('\n'));
}
if (fixes.length) notes.push('## Fixes', fixes.map((fix) => `- ${escape(fix.title)}`).join('\n'));
console.log(notes.join('\n\n'));
