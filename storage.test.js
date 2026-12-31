const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const K = { L: 'fittrack_logs_v1', P: 'fittrack_plans_v1', W: 'fittrack_warmups_v1', A: 'fittrack_active_plan_v1', T: 'fittrack_timer_preset_v1', C: 'fittrack_cards_v1' };

test('Erststart lädt Beispieldaten (heute, vor 3 und vor 7 Tagen) und speichert sie', () => {
  const t = boot({ demo: true });
  const n = t.x('seed()').length;
  assert.equal(t.S().logs.length, n);
  assert.equal(t.store(K.L).length, n);
  assert.deepEqual([...new Set(t.S().logs.map(l => l.date))].sort(), ['2026-12-07', '2026-12-11', '2026-12-14']);
  assert.ok(t.S().logs.every(l => l.sets.every(s => s.done === true)));
  assert.equal(t.errors.length, 0);
});

test('vorhandene Daten werden geladen, nicht überschrieben', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-01', 'Rudern', [W(20, 10)])] } });
  assert.equal(t.S().logs.length, 1);
});

test('kaputte Daten: kein Überschreiben mit Beispieldaten, Original bleibt im Export', async () => {
  const t = boot({ storage: { [K.L]: 'nope{', [K.P]: '{"planA' } });
  assert.equal(t.S().logs.length, 0);
  assert.equal(t.S().plans.planA.name, 'Plan A (Standard)');
  assert.ok(t.toasts().every(m => /beschädigt/.test(m)));
  await t.w.exportJSON();
  const d = JSON.parse(t.w.__blobs[0].parts[0]).damaged;
  assert.deepEqual(Object.values(d).sort(), ['nope{', '{"planA']);
  t.w.clearAll(); t.confirmYes();                          // „Alles löschen“ entfernt auch die Kopien
  assert.deepEqual(Object.keys(t.w.localStorage).filter(k => k.includes('defekt')), []);
  await t.w.exportJSON();
  assert.equal('damaged' in JSON.parse(t.w.__blobs[1].parts[0]), false);
});

test('gespeicherte Pläne inkl. eigener Pläne werden geladen', () => {
  const t = boot({ storage: { [K.P]: { planA: { name: 'A neu', exercises: [{ name: 'X', type: 'weight' }] }, mein: { name: 'Mein', exercises: [], visible: false } } } });
  assert.equal(t.S().plans.planA.name, 'A neu');
  assert.equal(t.S().plans.mein.name, 'Mein');
  assert.equal(t.S().plans.planB, undefined); // gelöschter Plan kommt nicht zurück
});

test('ungültige Planstruktur wird ignoriert', () => {
  const t = boot({ storage: { [K.P]: { planA: { name: 'kaputt' }, planB: null } } });
  assert.equal(t.S().plans.planA.name, 'Plan A (Standard)');
});

test('gelöschter Standardplan bleibt nach dem Neustart gelöscht', () => {
  const t = boot();
  t.w.delPlan('planA'); t.confirmYes();
  const again = boot({ storage: { [K.P]: t.store(K.P), [K.A]: '"planA"' } });
  assert.deepEqual(Object.keys(again.S().plans), ['planB']);
  assert.equal(again.S().ap, 'planB');
});

test('aktiver Plan wird wiederhergestellt, unbekannter ignoriert', () => {
  assert.equal(boot({ storage: { [K.A]: '"planB"' } }).S().ap, 'planB');
  assert.equal(boot({ storage: { [K.A]: '"gibtsnicht"' } }).S().ap, 'planA');
  assert.equal(boot({ storage: { [K.A]: '"constructor"' } }).S().ap, 'planA');
});

test('Timer-Voreinstellung und Aufwärmen werden geladen', () => {
  const t = boot({ storage: { [K.T]: 120, [K.W]: { '2026-12-14': true } } });
  assert.equal(t.$('ttext').textContent, '02:00');
  assert.equal(t.$('warm').checked, true);
});

test('Schreibfehler im Speicher brechen die App nicht ab', () => {
  const t = boot();
  t.w.Storage.prototype.setItem = () => { throw new Error('quota'); };
  assert.doesNotThrow(() => t.x('saveL()'));
  assert.doesNotThrow(() => t.call('switchPlan', 'planB'));
});

test('kaputte Diagramm-Karten fallen auf Standard zurück', () => {
  const t = boot({ storage: { [K.C]: 'junk' } });
  t.w.tab('analytics');
  assert.deepEqual(t.plain(t.S().cards.map(c => c.kind)), ['chart', 'freq']);
});

test('Schreibfehler werden gemeldet, ohne gleichzeitig Erfolg zu melden', () => {
  const t = boot();
  const set = t.w.Storage.prototype.setItem;
  t.w.Storage.prototype.setItem = () => { throw new Error('quota'); };
  t.S().plans.planA.exercises.length = 1;                  // letzte Übung: „Training fertig“ meldet Erfolg
  t.w.openLog(0); t.w.allDone(); t.w.finish();
  assert.equal(t.toasts().length, 1);
  assert.match(t.toasts()[0], /^Nicht gespeichert!/);
  t.w.Storage.prototype.setItem = set;
  t.T.runTimeouts();                                       // nächste Aktion meldet wieder normal
  t.w.openLog(0); t.w.finish();
  assert.match(t.toasts().at(-1), /gespeichert! ✓/);
});
