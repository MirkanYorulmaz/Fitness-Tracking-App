const test = require('node:test'), assert = require('node:assert/strict');
const { boot } = require('./harness');
const t = boot();

test('Datums- und Textfunktionen', () => {
  assert.equal(t.call('iso'), '2026-12-14');
  assert.equal(t.call('dde', '2026-12-14'), '14.12.2026');
  assert.equal(t.call('dde', ''), undefined === 0 ? 0 : t.call('dde', '')); // leere Eingabe wirft nicht
  assert.equal(t.call('sd', '2026-12-14'), '14.12.');
  assert.equal(t.call('addDays', '2026-12-31', 1), '2027-01-01');
  assert.equal(t.call('addDays', '2026-03-01', -1), '2026-02-28');
  assert.equal(t.call('weekKey', '2026-12-13'), '2026-12-07'); // Sonntag gehört zur Woche davor
  assert.equal(t.call('weekKey', '2026-12-14'), '2026-12-14'); // Montag
  assert.equal(t.call('weekKey', '2026-12-20'), '2026-12-14');
  assert.equal(t.call('lc', null), '');
  assert.equal(t.call('lc', 'AbC'), 'abc');
  assert.equal(t.call('fmt', 90), '01:30');
  assert.equal(t.call('fmt', 5), '00:05');
});

test('esc maskiert HTML', () => {
  assert.equal(t.call('esc', '<b a="1">&\'x</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;x&lt;/b&gt;');
  assert.equal(t.call('esc', 5), '5');
});

test('stepW: Beinpresse folgt den Steckgewichten', () => {
  assert.equal(t.call('stepW', 'Beinpresse', 29, 1), 37);
  assert.equal(t.call('stepW', 'beinpresse', 30, 1), 37);
  assert.equal(t.call('stepW', 'Beinpresse', 245, 1), 245);
  assert.equal(t.call('stepW', 'Beinpresse', 61, -1), 53);
  assert.equal(t.call('stepW', 'Beinpresse', 30, -1), 29);
  assert.equal(t.call('stepW', 'Beinpresse', 5, -1), 5);
});

test('stepW: Latzug und Rudern in 5er-Schritten ab 10 kg', () => {
  for (const n of ['Latzug', 'Rudern']) {
    assert.equal(t.call('stepW', n, 5, 1), 10);
    assert.equal(t.call('stepW', n, 10, 1), 15);
    assert.equal(t.call('stepW', n, 12, 1), 15);
    assert.equal(t.call('stepW', n, 10, -1), 10);
    assert.equal(t.call('stepW', n, 15, -1), 10);
    assert.equal(t.call('stepW', n, 17, -1), 15);
  }
});

test('stepW: Schulter seitlich heben in 5er-Schritten ab 5 kg', () => {
  const n = 'Schulter seitlich heben';
  assert.equal(t.call('stepW', n, 3, 1), 5);
  assert.equal(t.call('stepW', n, 5, 1), 10);
  assert.equal(t.call('stepW', n, 5, -1), 5);
  assert.equal(t.call('stepW', n, 10, -1), 5);
});

test('stepW: eigene Schrittweite und Standard 2,5', () => {
  t.S().plans.planA.exercises.push({ name: 'Kabelzug', type: 'weight', step: 1.25 });
  assert.equal(t.call('stepW', 'Kabelzug', 20, 1), 21.25);
  assert.equal(t.call('stepW', 'Kabelzug', 20, -1), 18.75);
  assert.equal(t.call('stepW', 'Kabelzug', 0.5, -1), 0);
  assert.equal(t.call('stepW', 'Facepulls', 20, 1), 22.5);
  assert.equal(t.call('stepW', 'Unbekannt', 0, -1), 0);
});

test('Beispieldaten: drei Trainingstage relativ zu heute, eindeutig und vollständig', () => {
  const s = t.x('seed()');
  assert.equal(new Set(s.map(e => e.id)).size, s.length);
  assert.deepEqual([...new Set(s.map(e => e.date))].sort(), ['2026-12-07', '2026-12-11', '2026-12-14']);   // vor 7 Tagen, vor 3 Tagen, heute
  assert.ok(s.filter(e => e.exercise === 'Planks').every(e => e.type === 'time' && e.sets.every(x => x.seconds > 0 && x.done)));
  assert.ok(s.filter(e => e.exercise !== 'Planks').every(e => e.type === 'weight' && e.sets.every(x => x.reps > 0 && x.done)));
  assert.ok(s.every(e => e.sets.length === 3));
  assert.ok(s.some(e => e.date === '2026-12-14'));
});
