// Keeps the player's progress in their browser.
//
//   save.set('coins', 3);
//   save.get('coins', 0);   // 0 when nothing was saved yet
//   save.remove('coins');
//
// Every published version stays playable, so each one has its own save. The first
// time a player opens a new version, it starts from a copy of the previous save.
import { VERSION } from './version.js';

export const save = (() => {
  const PREFIX = 'iterate-v';
  const [major, minor] = VERSION.match(/\d+/g)?.map(Number) ?? [Infinity, 0]; // dev comes after everything
  const KEY = VERSION === 'dev' ? 'iterate-dev' : `${PREFIX}${major}.${minor}`;
  let data;

  // Storage can be blocked or full: the game goes on, without saving.
  function attempt(action) {
    try {
      return action();
    } catch (error) {
      console.warn(`save unavailable: ${error.message}`);
      return null;
    }
  }

  function read(key) {
    const value = attempt(() => JSON.parse(localStorage.getItem(key)));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  }

  function previous() {
    const older = (attempt(() => Object.keys(localStorage)) ?? [])
      .map((key) => key.match(/^iterate-v(\d+)\.(\d+)$/))
      .filter((match) => match && (match[1] - major || match[2] - minor) < 0)
      .sort((a, b) => b[1] - a[1] || b[2] - a[2]);
    for (const [key] of older) {
      const found = read(key);
      if (found) return found;
    }
    return {};
  }

  function load() {
    return data ??= read(KEY) ?? previous();
  }

  function write(change) {
    data = read(KEY) ?? load(); // another tab may have saved in the meantime
    change(data);
    attempt(() => localStorage.setItem(KEY, JSON.stringify(data)));
  }

  return {
    get: (name, fallback) => (Object.hasOwn(load(), name) ? structuredClone(load()[name]) : fallback),
    set: (name, value) => write((all) => { all[name] = structuredClone(value); }),
    remove: (name) => write((all) => { delete all[name]; }),
  };
})();
