// Feste Übungs-ID: Übernahme alter Daten, Umbenennen, Muskelgruppen
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const K = { L: 'fittrack_logs_v1', P: 'fittrack_plans_v1', X: 'fittrack_exercises_v1', C: 'fittrack_cards_v1' };
const ex = (t, n) => t.S().ex.find(e => e.name === n);
const edit = (t, name, o) => { t.w.openEdit(name); for (const [k, v] of Object.entries(o)) t.$(k).value = v; t.w.addEx(); };
const strip = a => a.map(({ exId, ...l }) => l);
const importFile = async (t, data) => {
  t.w.FileReader = class { readAsText(f) { this.onload({ target: { result: f } }); } };
  t.w.importJSON({ target: { files: [JSON.stringify(data)], value: '' } });
  t.confirmYes();
};

test('Daten der alten Version: kein Eintrag geht verloren, alle bekommen eine ID', () => {
  const t = boot(), old = strip(t.plain(t.S().logs)), saved = t.store(K.L);
  assert.equal(saved.length, old.length);
  assert.deepEqual(strip(saved), old);
  assert.ok(saved.every(l => t.S().ex.find(e => e.id === l.exId).name === l.exercise));
  assert.equal(t.S().plans.planA.exercises[0], t.S().plans.planB.exercises[0]); // eine Übung, zwei Pläne
  // Neustart: IDs bleiben gleich
  const again = boot({ storage: { [K.L]: saved, [K.P]: t.store(K.P), [K.X]: t.store(K.X) } });
  assert.deepEqual(again.plain(again.S().ex), t.plain(t.S().ex));
  assert.deepEqual(again.plain(again.S().logs), saved);
});

test('unterschiedliche Schreibweise und fremde Übungen werden zugeordnet', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-01', 'beinpresse', [W(40, 10)]), log('2026-12-02', 'Dips', [W(0, 10)]), { id: 'x', date: '2026-12-03', sets: [] }], [K.C]: [{ id: 'c1', kind: 'chart', ex: 'beinpresse', tf: 'all', met: 'maxW' }] } });
  assert.equal(t.S().logs[0].exercise, 'Beinpresse');
  assert.equal(ex(t, 'Dips').id, t.S().logs[1].exId);
  t.w.tab('analytics');
  assert.equal(t.S().cards[0].ex, 'Beinpresse');
});

test('Umbenennen wirkt in Plänen, Verlauf und Diagrammen und übersteht den Neustart', () => {
  const t = boot(), id = ex(t, 'Beinpresse').id, n = t.S().logs.filter(l => l.exercise === 'Beinpresse').length;
  t.w.openLog(0);
  edit(t, 'Beinpresse', { addName: ' Leg Press ' });
  assert.equal(t.$('mtitle').textContent, 'Leg Press');
  t.w.tog(0); t.w.closeLog();
  const again = boot({ storage: { [K.L]: t.store(K.L), [K.P]: t.store(K.P), [K.X]: t.store(K.X), [K.C]: t.store(K.C) } });
  for (const a of [t, again]) {
    assert.equal(ex(a, 'Leg Press').id, id);
    assert.equal(a.S().logs.filter(l => l.exercise === 'Leg Press' && l.exId === id).length, n + 1);
    assert.equal(a.S().logs.some(l => l.exercise === 'Beinpresse'), false);
    assert.equal(a.S().plans.planB.exercises[0].name, 'Leg Press');
    assert.equal(a.call('stepW', 'Leg Press', 5, 1), 13); // Stufen bleiben
    a.w.tab('analytics');
    assert.equal(a.S().cards[0].ex, 'Leg Press');
    assert.equal(a.Chart.instances.at(-1).cfg.data.labels.length, n + 1);
  }
});

test('nach Abbruch mitten im Umbenennen zählt die ID', () => {
  const t = boot(), x = t.store(K.X); x.find(e => e.name === 'Latzug').name = 'Lat Pulldown';
  const again = boot({ storage: { [K.L]: t.store(K.L), [K.P]: t.store(K.P), [K.X]: x } });
  assert.equal(again.S().logs.filter(l => l.exercise === 'Lat Pulldown').length, 2);
  assert.equal(again.S().plans.planA.exercises[2].name, 'Lat Pulldown');
});

test('Umbenennen lehnt vergebene und leere Namen ab', () => {
  const t = boot();
  edit(t, 'Latzug', { addName: 'rudern' });
  assert.ok(t.toasts().some(m => /gibt es schon/.test(m)));
  t.$('addName').value = ' '; t.w.addEx();
  assert.ok(t.toasts().some(m => /Namen eingeben/.test(m)));
  assert.ok(ex(t, 'Latzug'));
  t.$('addName').value = 'LATZUG'; t.w.addEx();
  assert.ok(ex(t, 'LATZUG'));
});

test('Filter im Verlauf fällt nach dem Umbenennen auf alle zurück', () => {
  const t = boot();
  t.w.tab('history'); t.$('hf').value = 'Rudern'; t.w.tab('training');
  edit(t, 'Rudern', { addName: 'Kabelrudern' });
  t.w.tab('history');
  assert.equal(t.$('hf').value, 'ALL');
});

test('Muskelgruppen: Voreinstellung, Auswahl, Gliederung und Sortierung', () => {
  const t = boot();
  assert.equal(ex(t, 'Latzug').group, 'Rücken');
  assert.match(t.$('list').children[0].textContent, /Beine/);
  edit(t, 'Facepulls', { addGroup: 'Rücken' });
  edit(t, 'Planks', { addGroup: '' });
  const again = boot({ storage: { [K.L]: t.store(K.L), [K.P]: t.store(K.P), [K.X]: t.store(K.X) } });
  assert.equal(ex(again, 'Planks').group, '');
  t.w.tab('history');
  assert.deepEqual([...t.$('hf').querySelectorAll('optgroup')].map(o => o.label), ['Brust', 'Rücken', 'Schultern', 'Beine', 'Ohne Muskelgruppe']);
  t.w.openManage(); t.w.sortPlan();
  assert.deepEqual(t.store(K.P).planA.exercises.map(e => e.name), ['Brustpresse', 'Latzug', 'Rudern', 'Hyperextensions', 'Facepulls', 'Schulter seitlich heben', 'Beinpresse', 'Planks']);
});

test('aus dem Plan entfernte Übungen bleiben bearbeitbar und kommen mit Verlauf zurück', () => {
  const t = boot(), id = ex(t, 'Facepulls').id;
  t.w.openManage(); t.w.rm(6); t.confirmYes();
  assert.match(t.$('restl').textContent, /Nur im Verlauf.*Facepulls/s);
  t.$('restl').querySelector('button').click();
  t.$('addGroup').value = 'Arme'; t.w.addEx();
  t.w.openAdd('planA'); t.$('addName').value = 'facepulls'; t.w.addEx();
  assert.deepEqual(t.plain(t.S().plans.planA.exercises.at(-1)), { id, name: 'Facepulls', type: 'weight', group: 'Arme' });
  assert.equal(t.$('restl').textContent, '');
  t.w.openAdd('planB'); t.$('addName').value = 'Facepulls'; t.$('addType').value = 'time'; t.w.addEx();
  assert.ok(t.toasts().some(m => /schon als Kraft-Übung/.test(m)));
  t.w.openAdd('planB'); t.$('addName').value = 'Planks 2'; t.$('addType').value = 'time'; t.$('addGroup').value = 'Core'; t.w.addEx();
  assert.equal(ex(t, 'Planks 2').group, 'Core');
});

test('Import: altes Backup ohne IDs und neues Backup mit IDs', async () => {
  const t = boot(), old = { logs: strip(t.plain(t.S().logs)), plans: { planA: { name: 'Alt', exercises: [{ name: 'Beinpresse', type: 'weight' }, { name: 'BEINPRESSE', type: 'weight' }] } } };
  edit(t, 'Beinpresse', { addName: 'Leg Press' });
  await importFile(t, old);
  assert.deepEqual(strip(t.store(K.L)), old.logs);
  assert.deepEqual(t.S().plans.planA.exercises.length, 1);
  assert.ok(t.S().logs.every(l => l.exId));
  edit(t, 'Beinpresse', { addName: 'Presse' });
  await t.w.exportJSON();
  const backup = JSON.parse(t.w.__blobs.at(-1).parts[0]);
  const fresh = boot();
  await importFile(fresh, backup);
  assert.deepEqual(fresh.plain(fresh.S().ex), t.plain(t.S().ex));
  assert.deepEqual(fresh.store(K.L), t.store(K.L));
});

test('unsichere IDs und Gruppen aus Backups werden ersetzt', async () => {
  const t = boot();
  await importFile(t, { exercises: [{ id: "x');alert(1)//", name: 'Dips', group: '<b>' }, null, { name: 5 }], logs: [{ ...log('2026-12-01', 'Dips', [W(1, 1)]), exId: "x');alert(1)//" }] });
  assert.match(ex(t, 'Dips').id, /^[\w-]+$/);
  assert.equal(ex(t, 'Dips').group, '');
  assert.equal(t.S().logs[0].exId, ex(t, 'Dips').id);
});

test('Beispieldaten laden ordnet die Einträge zu', () => {
  const t = boot();
  t.w.resetSeed(); t.confirmYes();
  assert.ok(t.store(K.L).every(l => l.exId));
});
