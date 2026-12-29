const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const validate = require('../tools/validate-demo');

const DEMOS = path.join(__dirname, '..', 'demos');
const errors = (...steps) => validate({ steps }).join();

test('accepts every scenario of the game', () => {
  for (const file of fs.readdirSync(DEMOS)) {
    assert.deepEqual(validate(JSON.parse(fs.readFileSync(path.join(DEMOS, file), 'utf8'))), [], file);
  }
});

test('explains what is wrong', () => {
  assert.match(errors(), /must not be empty/);
  assert.match(errors({ action: 'jump' }), /action must be one of/);
  assert.match(errors({ action: 'wait' }), /seconds is missing/);
  assert.match(errors({ action: 'wait', seconds: 0 }), /must be more than 0/);
  assert.match(errors({ action: 'wait', seconds: 1, extra: 1 }), /extra is unknown/);
  assert.match(errors({ action: 'press', keys: ['Arrowright'] }), /not valid: Arrowright/);
  assert.match(errors({ action: 'point', at: { x: 75, y: 0 }, seconds: 1 }), /at.x must be at most 1/);
  assert.match(validate({ screen: 'tv', steps: [{ action: 'wait', seconds: 1 }] }).join(), /screen must be one of/);
});
