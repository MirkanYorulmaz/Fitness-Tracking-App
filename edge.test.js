// Randfälle: kaputte oder ungewöhnliche Daten, fehlende Gerätefunktionen, Sonderpfade
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const K = { L: 'fittrack_logs_v1', C: 'fittrack_cards_v1', D: 'fittrack_defaults_v1', W: 'fittrack_warmups_v1', T: 'fittrack_timer_preset_v1' };
const FREQ = { id: 'freq', kind: 'freq' };
const one = (id, over = {}) => ({ id, kind: 'chart', ex: 'Beinpresse', tf: 'all', met: 'maxW', ...over });
const ALL = ['maxW', 'rm', 'vol', 'totR', 'avgR', 'setR', 'maxS', 'totS'];

test('Einträge ohne Sätze oder mit lückenhaften Werten bringen nichts zum Absturz', () => {
  const bad = [
    { id: 'a', date: '2026-12-10', exercise: 'Beinpresse', type: 'weight', note: '' },
    { id: 'b', date: '2026-12-11', exercise: 'Beinpresse', type: 'weight', note: '', sets: [] },
    { id: 'c', date: '2026-12-12', exercise: 'Beinpresse', type: 'weight', note: '', sets: [{ done: true }, { weight: null, reps: 'x', done: true }] }
  ];
  const t = boot({ storage: { [K.L]: bad, [K.C]: [one('c1', { mets: ALL }), FREQ] } });
  assert.equal(t.call('sum', null), '');
  assert.equal(t.call('sum', bad[0]), '');
  t.w.tab('analytics');
  for (const m of ['maxW', 'rm', 'vol', 'totR', 'avgR', 'setR']) t.w.cardSet('c1', 'met', m);
  t.w.tab('history'); t.w.exportTXT(); t.w.exportJSON();
  t.$('dateIn').value = '2026-12-13'; t.ev(t.$('dateIn'), 'change');
  t.w.openLog(0);
  assert.equal(t.S().sets.length, 2);
  assert.deepEqual(t.errors, []);
});

test('Durchschnitt ohne Sätze ist 0', () => {
  const t = boot({ storage: { [K.L]: [{ id: 'z', date: '2026-12-10', exercise: 'Beinpresse', type: 'weight', note: '', sets: [] }], [K.C]: [one('c1', { met: 'avgR', mets: ALL }), FREQ] } });
  t.w.tab('analytics');
  assert.deepEqual(t.plain([...t.Chart.instances.at(-1).cfg.data.datasets[0].data]), [0]);
});

test('Wdh. setzen, Satz löschen und Abhaken ohne bestehenden Eintrag', () => {
  const t = boot();
  t.w.openLog(0);
  t.w.allReps(15);
  assert.ok(t.S().sets.every(s => s.reps === 15));
  assert.equal(t.S().logs.filter(l => l.date === '2026-12-14').length, 0);   // nur im Fenster, noch nichts gespeichert
  t.w.delSet(2);
  assert.equal(t.S().sets.length, 2);
  t.w.tog(0); t.S().eid = null; t.w.tog(0);                                  // Eintrag ging verloren: kein Absturz
  assert.deepEqual(t.errors, []);
});

test('Speichern findet einen vorhandenen Eintrag auch ohne bekannte ID', () => {
  const t = boot();
  t.w.openLog(0);
  t.S().logs.push(log('2026-12-14', 'Beinpresse', [W(10, 5)]));
  t.w.tog(0);
  assert.equal(t.S().logs.filter(l => l.date === '2026-12-14' && l.exercise === 'Beinpresse').length, 1);
});

test('doppelte Einträge am selben Tag: Hinweis nennt die Vorlage', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-14', 'Beinpresse', [W(50, 10)]), { ...log('2026-12-14', 'Beinpresse', [W(60, 10)]), id: 'zweiter' }] } });
  t.w.openLog(0);
  assert.match(t.$('mhint').textContent, /Vorlage vom 14\.12\.2026/);
});

test('Hinzufügen ohne vorher geöffnetes Fenster nutzt den aktiven Plan', () => {
  const t = boot();
  t.$('addName').value = 'Dips'; t.w.addEx();
  assert.equal(t.S().plans.planA.exercises.at(-1).name, 'Dips');
});

test('firstVis: Rückfall auf den ersten Plan', () => {
  const t = boot();
  assert.equal(t.call('firstVis'), 'planA');
  t.S().plans.planA.visible = false; t.S().plans.planB.visible = false;
  assert.equal(t.call('firstVis'), 'planA');
});

test('Messgrößen ohne Karte und kaputte Standardwerte', () => {
  const t = boot({ storage: { [K.D]: 'null' } });
  assert.deepEqual(t.plain(t.call('metsFor', 'Rudern')).map(m => m[0]), ['maxW', 'rm', 'vol']);
  assert.deepEqual(t.plain(t.call('metsFor', 'Planks')).map(m => m[0]), ['maxS', 'totS']);
  t.w.tab('analytics');
  assert.deepEqual(t.plain(t.S().def), {});
});

test('Standard zurücksetzen ohne gespeicherten Standard', () => {
  const t = boot();
  t.w.tab('analytics'); t.w.cardSet('c1', 'tf', '3m'); t.w.openSet('c1');
  t.w.applyDefault();
  assert.equal(t.S().cards[0].tf, 'all');
});

test('Reihenfolge-Liste: unbekannte Messgröße und Sprung zu fehlender Karte', () => {
  const t = boot();
  t.w.tab('analytics'); t.S().cards[0].met = 'zzz'; t.w.renderOrder();
  assert.doesNotThrow(() => t.w.goCard(99));
  assert.match(t.$('olist').children[0].textContent, /Beinpresse/);
});

test('Timer-Voreinstellung und Aufwärmen mit ungültigen Werten', () => {
  const t = boot({ storage: { [K.T]: '"abc"', [K.W]: 'null' } });
  assert.equal(t.$('ttext').textContent, '01:30');
  assert.deepEqual(t.plain(t.S().warm), {});
});

test('Verlaufsliste ohne vorbereiteten Filter zeigt alles', () => {
  const t = boot();
  t.w.history_();
  assert.ok(t.$('hist').children.length > 0);
});

test('Ziehen mit einer einzigen Karte und ohne Vibration', () => {
  const t = boot({ vibrate: false, storage: { [K.C]: [FREQ] } });
  t.w.tab('analytics');
  const kids = t.layout(t.$('cards'));
  t.mouse(kids[0], 'pointermove', 10, 10);                         // Bewegung ohne vorheriges Drücken
  t.mouse(kids[0], 'pointerdown', 10, 20); t.T.runTimeouts();
  t.mouse(kids[0], 'pointermove', 10, 90);
  t.mouse(kids[0], 'pointerup', 10, 90);
  assert.equal(t.S().cards.length, 1);
  assert.deepEqual(t.errors, []);
});

test('ohne Diagramm-Karten: Karte anlegen gelingt auch ohne Scroll-Ziel', () => {
  const t = boot({ storage: { [K.C]: [FREQ] } });
  t.w.tab('analytics'); t.w.addCard();
  assert.equal(t.S().cards.length, 2);
});

test('Frequenz ohne Daten', () => {
  const t = boot({ storage: { [K.L]: [], [K.C]: [FREQ] } });
  t.w.tab('analytics');
  assert.match(t.$('fkpi').textContent, /Diesen Monat0/);
  assert.match(t.$('fkpi').textContent, /Ø pro Woche \(10 Wo\.\)0/);
});

test('XSS: Übungsnamen aus Backups werden überall maskiert', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const t = boot({ storage: { [K.L]: [log('2026-12-10', evil, [W(10, 10)], { note: evil })] } });
  t.w.tab('analytics'); t.w.openOrder(); t.w.addCard();
  t.w.tab('history');
  assert.equal(t.d.querySelectorAll('img').length, 0);
});
