const test = require('node:test'), assert = require('node:assert/strict');
const { boot } = require('./harness');
test('App startet und zeigt das Training', () => {
  const t = boot();
  assert.equal(t.$('hdate').textContent, 'Heute');
  assert.ok(t.$('list').children.length > 0);
});
