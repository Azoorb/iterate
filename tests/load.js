// Runs game files with fake browser features. Imports are ignored: what a file needs must be
// loaded before it or given in globals. Offsets do not change, to keep the coverage right.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const vm = require('vm');

module.exports = (files, names, globals = {}) => {
  const context = vm.createContext(globals);
  for (const file of files) {
    const full = path.join(__dirname, '..', 'game', file);
    const code = fs.readFileSync(full, 'utf8')
      .replace(/^import .*$|^export /gm, (text) => ' '.repeat(text.length));
    vm.runInContext(code, context, { filename: pathToFileURL(full).href });
  }
  return vm.runInContext(`({ ${names.join(', ')} })`, context);
};
