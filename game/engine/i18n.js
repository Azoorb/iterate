// Game texts, one file per language in lang/.
//
//   t('hello')                   // "Hello" or "Bonjour", depending on the player
//   t('coins', { count: 3 })     // picks singular or plural
//
// In lang/en.js:
//   hello: 'Hello',
//   coins: { one: '{count} coin', other: '{count} coins' },
//
// The language is the browser's, or the one in the address (?lang=fr).
// A text missing from a language shows in English.
import { en } from '../lang/en.js';
import { fr } from '../lang/fr.js';

export const i18n = (() => {
  const REFERENCE = 'en';
  const texts = {};
  let language = REFERENCE;

  const has = (code, key) => Object.hasOwn(texts, code) && (key === undefined || Object.hasOwn(texts[code], key));

  function use(code) {
    language = code;
    document.documentElement.lang = code;
  }

  function detect() {
    const asked = new URLSearchParams(location.search).get('lang');
    const wanted = [asked, ...navigator.languages].filter(Boolean).map((tag) => tag.toLowerCase().split('-')[0]);
    return wanted.find((code) => has(code)) ?? REFERENCE;
  }

  return {
    get language() { return language; },
    set language(code) {
      if (!has(code)) throw new Error(`unknown language: ${code}`);
      use(code);
    },
    get languages() { return Object.keys(texts); },
    add(code, entries) {
      texts[code] = entries;
      use(detect());
    },
    translate(key, values = {}) {
      const code = has(language, key) ? language : REFERENCE;
      if (!has(code, key)) {
        console.warn(`missing text: ${key}`);
        return key;
      }
      let text = texts[code][key];
      if (typeof text === 'object') {
        text = text[new Intl.PluralRules(code).select(values.count)] ?? text.other;
      }
      return text.replace(/\{(\w+)\}/g, (hole, name) => {
        if (!Object.hasOwn(values, name)) return hole;
        const value = values[name];
        return typeof value === 'number' ? new Intl.NumberFormat(code).format(value) : value;
      });
    },
  };
})();

i18n.add('en', en);
i18n.add('fr', fr);

export const t = i18n.translate;
