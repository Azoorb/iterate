const assert = require('node:assert');
const test = require('node:test');
const { N, select } = require('../tools/selection');

const idea = (text, votes, date = 0) => ({ text, votes, date });
const texts = (ideas) => ideas.map(({ text }) => text).join('');

test('takes the most voted ideas, oldest first when tied', () => {
  assert.equal(texts(select([idea('a', 1), idea('b', 9, 2), idea('c', 9, 1)], () => true)), 'cba');
});

test('replaces a refused idea with the next one', () => {
  const ideas = Array.from({ length: N + 3 }, (_, i) => idea(String.fromCharCode(97 + i), 100 - i));
  const kept = texts(select(ideas, ({ text }) => text !== 'b'));
  assert.equal(kept.length, N);
  assert.ok(kept.startsWith('acd'));
});

test('delivers what it can when there are few ideas', () => {
  assert.equal(select([idea('a', 1)], () => true).length, 1);
  assert.equal(select([], () => true).length, 0);
});
