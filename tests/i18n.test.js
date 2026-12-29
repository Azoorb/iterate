const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const load = require('./load');

const LANGUAGES = fs.readdirSync(path.join(__dirname, '..', 'game', 'lang')).map((file) => path.parse(file).name);

function open(languages, search = '') {
  const warnings = [];
  const document = { documentElement: {} };
  const game = load([...LANGUAGES.map((code) => `lang/${code}.js`), 'engine/i18n.js'], ['i18n', 't'], {
    document, navigator: { languages }, location: { search }, URLSearchParams,
    console: { warn: (message) => warnings.push(message) },
  });
  game.i18n.add('en', { hi: 'Hello {name}', only: 'English', coins: { one: '{count} coin', other: '{count} coins' } });
  game.i18n.add('fr', { hi: 'Bonjour {name}', coins: { one: '{count} pièce', other: '{count} pièces' } });
  return { ...game, document, warnings };
}

test('picks the language of the player', () => {
  assert.equal(open(['fr-CA', 'en']).i18n.language, 'fr');
  assert.equal(open(['de', 'fr']).i18n.language, 'fr');
  assert.equal(open(['de']).i18n.language, 'en');
  assert.equal(open(['en'], '?lang=fr').i18n.language, 'fr');
  assert.equal(open(['fr'], '?lang=constructor').i18n.language, 'fr');
  assert.equal(open(['fr']).document.documentElement.lang, 'fr');
  assert.deepEqual([...open(['fr']).i18n.languages].sort(), LANGUAGES, 'every file in lang/ is used');
});

test('fills in values and plurals', () => {
  const { i18n, t } = open(['fr']);
  assert.equal(t('hi', { name: '$& <b>' }), 'Bonjour $& <b>');
  assert.equal(t('hi'), 'Bonjour {name}');
  assert.equal(t('coins', { count: 0 }), '0 pièce');
  assert.match(t('coins', { count: 1500 }), /^1\s500 pièces$/);
  i18n.language = 'en';
  assert.equal(t('coins', { count: 0 }), '0 coins');
  assert.equal(t('coins', { count: 1 }), '1 coin');
});

test('falls back to English, then to the key', () => {
  const { t, warnings } = open(['fr']);
  assert.equal(t('only'), 'English');
  assert.equal(t('toString'), 'toString');
  assert.equal(warnings.length, 1);
});

test('refuses an unknown language', () => {
  assert.throws(() => { open(['fr']).i18n.language = 'xx'; }, /unknown language/);
});

test('every translation exists in English', () => {
  const texts = load(LANGUAGES.map((code) => `lang/${code}.js`), LANGUAGES);
  for (const code of LANGUAGES) {
    for (const key of Object.keys(texts[code])) assert.ok(key in texts.en, `${code}: ${key} is not in lang/en.js`);
  }
});
