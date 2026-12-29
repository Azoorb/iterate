const assert = require('node:assert');
const test = require('node:test');
const load = require('./load');

// Like the real one, saved values are the object's own keys.
function storage(initial = {}, blocked = false) {
  const guard = () => { if (blocked) throw new Error('denied'); };
  const methods = {
    getItem(key) { guard(); return Object.hasOwn(this, key) ? this[key] : null; },
    setItem(key, value) { guard(); this[key] = String(value); },
  };
  return Object.assign(Object.create(methods), initial);
}

function open(VERSION, localStorage, warnings = []) {
  const console = { warn: (message) => warnings.push(message) };
  return load(['engine/save.js'], ['save'], { VERSION, localStorage, structuredClone, console }).save;
}

test('keeps values between two visits', () => {
  const store = storage();
  assert.equal(open('v0.2.0', store).get('coins', 0), 0);
  open('v0.2.0', store).set('coins', 3);
  assert.equal(open('v0.2.0', store).get('coins', 0), 3);
  assert.equal(open('v0.2.1', store).get('coins', 0), 3, 'a fix keeps the same save');
});

test('removes values and keeps falsy ones', () => {
  const save = open('v0.2.0', storage());
  save.set('sound', false);
  assert.equal(save.get('sound', true), false);
  save.remove('sound');
  assert.equal(save.get('sound', true), true);
  assert.equal(save.get('toString', 'none'), 'none');
});

test('changing a value that was read does not change the save', () => {
  const save = open('v0.2.0', storage());
  save.set('bag', ['key']);
  save.get('bag').push('sword');
  assert.equal(save.get('bag').length, 1);
});

test('a new version starts from the previous save without touching it', () => {
  const store = storage({ 'iterate-v0.9': '{"coins":9}', 'iterate-v0.10': '{"coins":10}' });
  const save = open('v0.11.0', store);
  assert.equal(save.get('coins'), 10);
  save.set('coins', 11);
  assert.equal(store['iterate-v0.10'], '{"coins":10}');
  assert.equal(open('v0.8.0', store).get('coins', 0), 0, 'an older version ignores newer saves');
  assert.equal(open('dev', store).get('coins'), 11);
});

test('two tabs do not erase each other', () => {
  const store = storage();
  const [first, second] = [open('v0.2.0', store), open('v0.2.0', store)];
  first.get('a');
  second.get('b');
  first.set('a', 1);
  second.set('b', 2);
  assert.equal(open('v0.2.0', store).get('a'), 1);
});

test('survives damaged or blocked storage', () => {
  for (const damaged of ['{oops', 'null', '[1]', '5']) {
    const store = storage({ 'iterate-v0.4': damaged, 'iterate-v0.3': '{"coins":4}' });
    assert.equal(open('v0.4.0', store).get('coins', 0), 4);
  }
  const warnings = [];
  const save = open('v0.2.0', storage({}, true), warnings);
  save.set('coins', 1);
  assert.equal(save.get('coins'), 1);
  assert.ok(warnings.length > 0);
});
