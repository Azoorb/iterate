// Loads game files the way the page does, with fake browser features.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const vm = require('vm');

module.exports = (files, names, globals = {}) => {
  const context = vm.createContext(globals);
  for (const file of files) {
    const full = path.join(__dirname, '..', 'game', file);
    vm.runInContext(fs.readFileSync(full, 'utf8'), context, { filename: pathToFileURL(full).href });
  }
  return vm.runInContext(`({ ${names.join(', ')} })`, context);
};
