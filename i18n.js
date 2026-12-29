// Textes du jeu, un fichier par langue dans lang/.
//
//   t('hello')                   // « Bonjour » ou « Hello », selon le joueur
//   t('coins', { count: 3 })     // accord selon le nombre
//
// Dans lang/en.js :
//   hello: 'Hello',
//   coins: { one: '{count} coin', other: '{count} coins' },
//
// La langue est celle du navigateur, ou celle de l'adresse (?lang=fr).
// Un texte absent d'une langue s'affiche en anglais.
const i18n = (() => {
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
      if (!has(code)) throw new Error(`langue inconnue : ${code}`);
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
        console.warn(`texte manquant : ${key}`);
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

const t = i18n.translate;
