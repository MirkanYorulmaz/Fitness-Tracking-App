// Gewichtsstufen je Übung: gleichmäßige Schritte, eigene Liste, freie Eingabe
const test = require('node:test'), assert = require('node:assert/strict');
const { boot } = require('./harness');
const P = 'fittrack_plans_v1';
const fill = (t, o) => { for (const [k, v] of Object.entries(o)) t.$(k).value = v; t.w.addModeChg(); };
const edit = (t, name, o) => { t.w.openEdit(name); fill(t, o); t.w.addEx(); };

test('Beinpresse behält ihre bisherigen Stufen und lässt sich umstellen', () => {
  const t = boot(), next = (c, d) => t.call('stepW', 'Beinpresse', c, d);
  t.w.openEdit('Beinpresse');
  assert.deepEqual(['addStep', 'addMin', 'addMax'].map(k => t.$(k).value), ['8', '5', '245']);
  assert.match(t.$('addPrev').textContent, /5 · 13 · 21 · 29 · 37 · 45 … kg/);
  fill(t, { addStep: '10', addMin: '20', addMax: '45' }); t.w.addEx();
  assert.deepEqual([next(20, 1), next(33, 1), next(33, -1), next(40, 1), next(45, 1), next(45, -1), next(20, -1)], [30, 40, 30, 45, 45, 40, 20]);
  // gilt in allen Plänen und bleibt gespeichert
  for (const k of ['planA', 'planB']) assert.deepEqual(t.store(P)[k].exercises[0], { id: t.S().ex[0].id, name: 'Beinpresse', group: 'Beine', type: 'weight', step: 10, min: 20, max: 45 });
  edit(t, 'Beinpresse', { addStep: '', addMin: '', addMax: '' });
  assert.equal(next(5, 1), 13); // leer = wieder Voreinstellung
});

test('eigene Liste von Stufen, Schreibweisen und Grenzen', () => {
  const t = boot(), next = (c, d) => t.call('stepW', 'Brustpresse', c, d);
  edit(t, 'Brustpresse', { addMode: 'list', addList: '20 5 12,5 abc 5' });
  assert.deepEqual(t.store(P).planA.exercises[1].steps, [5, 12.5, 20]);
  assert.deepEqual([next(5, 1), next(13, 1), next(13, -1), next(20, 1), next(30, 1), next(30, -1), next(3, -1)], [12.5, 20, 12.5, 20, 30, 20, 3]);
  assert.deepEqual(t.plain(t.call('parseSteps', '5, 10, 12,5')), [5, 10, 12.5]);
  assert.deepEqual(t.plain(t.call('parseSteps', '5,10,15')), [5, 10, 15]);
  assert.deepEqual(t.plain(t.call('parseSteps', '5;7,5')), [5, 7.5]);
  t.w.openEdit('Brustpresse');
  assert.equal(t.$('addMode').value, 'list');
  assert.equal(t.$('addList').value, '5 12,5 20');
  t.w.openManage();
  assert.match(t.$('manl').textContent, /5 · 12,5 · 20 kg/);
});

test('ungültige Stufen werden nicht gespeichert', () => {
  const t = boot();
  edit(t, 'Brustpresse', { addMode: 'list', addList: 'x' });
  assert.ok(t.toasts().some(m => /mindestens eine Stufe/.test(m)));
  assert.equal(t.$('addm').classList.contains('hidden'), false);
  fill(t, { addMode: 'grid', addMin: '50', addMax: '40' }); t.w.addEx();
  assert.ok(t.toasts().some(m => /größer als/.test(m)));
  t.w.openAdd(); fill(t, { addName: 'Neu', addMode: 'list', addList: '' }); t.w.addEx();
  assert.equal(t.S().plans.planA.exercises.length, 8);
  assert.equal(t.S().plans.planA.exercises[1].steps, undefined);
});

test('nur ein Höchstgewicht: Standardschritt bis zur Grenze', () => {
  const t = boot();
  edit(t, 'Facepulls', { addMax: '20' });
  assert.equal(t.call('stepW', 'Facepulls', 19, 1), 20);
  assert.equal(t.call('stepW', 'Facepulls', 19, -1), 16.5);
  t.w.openManage();
  assert.match(t.$('manl').textContent, /2,5-kg-Schritte bis 20 kg/);
});

test('dieselbe Übung in einem weiteren Plan übernimmt die Stufen', () => {
  const t = boot();
  edit(t, 'Facepulls', { addStep: '3' });
  t.w.openAdd('planB'); t.$('addName').value = 'Facepulls'; t.w.addEx();
  assert.equal(t.S().plans.planB.exercises.at(-1).step, 3);
  assert.equal(t.S().plans.planB.exercises.at(-1), t.S().plans.planA.exercises[6]); // dieselbe Übung
  t.S().plans.planB.exercises.pop();
  t.w.openAdd('planB'); fill(t, { addName: 'Facepulls', addStep: '4' }); t.w.addEx();
  assert.equal(t.S().plans.planA.exercises.find(e => e.name === 'Facepulls').step, 4);
});

test('freies Gewicht zwischen den Stufen bleibt erhalten, danach rastet + ein', () => {
  const t = boot();
  t.w.openLog(0); t.w.setv(0, 'weight', '47.25'); t.w.tog(0);
  assert.equal(t.store('fittrack_logs_v1').at(-1).sets[0].weight, 47.25);
  t.w.adj(0, 'weight', 1);
  assert.equal(t.S().sets[0].weight, 53);
  assert.equal(t.$('stepRow').classList.contains('hidden'), false);
  t.w.closeLog(); t.w.openLog(7);
  assert.equal(t.$('stepRow').classList.contains('hidden'), true); // Planks: Zeit
  t.w.openEdit('gibtsnicht');
  assert.equal(t.$('addm').classList.contains('hidden'), true);
});

test('Stufen aus Backups werden geprüft', () => {
  const t = boot(), v = e => t.plain(t.call('validPlans', { a: { name: 'A', exercises: [{ name: 'X', type: 'weight', ...e }] } }).a.exercises[0]);
  assert.deepEqual(v({ steps: ['10', -1, 5, null] }), { name: 'X', type: 'weight', steps: [5, 10] });
  assert.deepEqual(v({ step: '2,5', min: 10, max: 5 }), { name: 'X', type: 'weight', step: 2.5, min: 10 });
  assert.deepEqual(v({ steps: 'x', min: 3 }), { name: 'X', type: 'weight' });
});
