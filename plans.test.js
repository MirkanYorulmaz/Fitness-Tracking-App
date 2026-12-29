const test = require('node:test'), assert = require('node:assert/strict');
const { boot } = require('./harness');
const names = t => [...t.$('list').children].map(c => c.querySelector('h3').textContent);

test('Planleiste zeigt sichtbare Pläne, aktiver ist markiert', () => {
  const t = boot();
  const b = [...t.$('planbar').children];
  assert.deepEqual(b.map(x => x.textContent), ['Plan A (Standard)', 'Plan B (Variante)']);
  assert.match(b[0].className, /bg-emerald-500/);
  assert.doesNotMatch(b[1].className, /bg-emerald-500/);
});

test('Plan wechseln lädt dessen Übungen und merkt sich die Wahl', () => {
  const t = boot();
  t.$('planbar').children[1].click();
  assert.ok(names(t).includes('Kurzhantel rudern'));
  assert.equal(t.store('fittrack_active_plan_v1'), 'planB');
  assert.match(t.$('planbar').children[1].className, /bg-emerald-500/);
});

test('neuer Plan ist hinterlegt, bis man ihn sichtbar macht', () => {
  const t = boot();
  t.w.addPlan();
  const k = Object.keys(t.S().plans).at(-1);
  assert.equal(t.S().plans[k].visible, false);
  assert.equal(t.S().me, k);
  assert.equal(t.$('planbar').children.length, 2);
  assert.ok(t.toasts().some(m => /Plan angelegt/.test(m)));
  t.w.planVis(k, true);
  t.w.renderPlanBar();
  assert.equal(t.$('planbar').children.length, 3);
  t.w.switchPlan(k);
  assert.match(t.$('list').textContent, /noch leer/);
});

test('ein verborgener, aber aktiver Plan bleibt in der Leiste', () => {
  const t = boot();
  t.w.addPlan();
  const k = Object.keys(t.S().plans).at(-1);
  t.w.switchPlan(k);
  assert.equal(t.$('planbar').children.length, 3);
});

test('Plan ausblenden: letzter sichtbarer bleibt, aktiver wechselt', () => {
  const t = boot();
  t.w.planVis('planA', false);
  assert.equal(t.S().ap, 'planB');
  assert.equal(t.store('fittrack_active_plan_v1'), 'planB');
  t.w.planVis('planB', false);
  assert.equal(t.S().plans.planB.visible !== false, true);
  assert.ok(t.toasts().some(m => /Mindestens ein Plan/.test(m)));
  t.w.planVis('planA', true);
  assert.equal(t.S().plans.planA.visible, true);
});

test('Plan umbenennen: Leerzeichen entfernt, leerer Name ignoriert', () => {
  const t = boot();
  t.w.openManage();
  t.w.planName('planA', '  Push  ');
  assert.match(t.$('msub').textContent, /Push/);
  assert.equal(t.S().plans.planA.name, 'Push');
  t.w.planName('planA', '   ');
  assert.equal(t.S().plans.planA.name, 'Push');
  assert.equal(t.store('fittrack_plans_v1').planA.name, 'Push');
});

test('Plan löschen mit Rückfrage', () => {
  const t = boot();
  t.w.delPlan('planB');
  assert.equal(t.$('conf').classList.contains('hidden'), false);
  t.confirmYes();
  assert.equal(t.S().plans.planB, undefined);
  t.w.delPlan('planA'); // letzter Plan
  assert.ok(t.toasts().some(m => /letzte Plan/.test(m)));
  assert.ok(t.S().plans.planA);
});

test('Plan löschen: aktiver Plan und Sichtbarkeit werden nachgezogen', () => {
  const t = boot();
  t.w.addPlan();
  const k = Object.keys(t.S().plans).at(-1);
  t.S().plans.planB.visible = false; t.S().plans.planA.visible = false;
  t.w.switchPlan('planA'); t.S().me = 'planA';
  t.w.delPlan('planA'); t.confirmYes();
  assert.equal(t.S().ap, 'planB');
  assert.equal(t.S().me, 'planB');
  assert.ok(Object.values(t.S().plans).some(p => p.visible !== false));
  assert.ok(k);
});

test('Übung hinzufügen: Prüfungen, Schrittweite, Zeitübung', () => {
  const t = boot();
  t.w.openAdd();
  assert.equal(t.$('addm').classList.contains('hidden'), false);
  t.w.addEx();
  assert.ok(t.toasts().some(m => /Namen eingeben/.test(m)));
  t.$('addName').value = 'beinpresse';
  t.w.addEx();
  assert.ok(t.toasts().some(m => /schon im Plan/.test(m)));
  t.$('addName').value = 'Kabelzug'; t.$('addStep').value = '1.25';
  t.w.addEx();
  const ex = t.S().plans.planA.exercises.at(-1);
  assert.deepEqual(t.plain(ex), { id: ex.id, name: 'Kabelzug', group: '', type: 'weight', step: 1.25 });
  assert.equal(t.$('addm').classList.contains('hidden'), true);
  assert.ok(names(t).includes('Kabelzug'));
  t.w.openAdd(); t.$('addName').value = 'Ohne'; t.w.addEx();
  assert.equal(t.S().plans.planA.exercises.at(-1).step, undefined); // leer → Standard 2,5
  t.w.openAdd(); t.$('addType').value = 'time'; t.w.addTypeChg();
  assert.equal(t.$('addStepRow').classList.contains('hidden'), true);
  t.$('addName').value = 'Seitstütz'; t.$('addStep').value = '5'; t.w.addEx();
  assert.deepEqual(t.plain(t.S().plans.planA.exercises.at(-1)), { id: t.S().plans.planA.exercises.at(-1).id, name: 'Seitstütz', group: '', type: 'time' });
  t.w.openAdd();
  assert.equal(t.$('addType').value, 'weight');
  assert.equal(t.$('addStepRow').classList.contains('hidden'), false);
});

test('Übung kann in einen nicht aktiven Plan eingefügt werden', () => {
  const t = boot();
  t.w.openManage(); t.S().me = 'planB';
  t.w.openAdd('planB'); t.$('addName').value = 'Dips'; t.w.addEx();
  assert.equal(t.S().plans.planB.exercises.at(-1).name, 'Dips');
  assert.equal(t.S().plans.planA.exercises.some(e => e.name === 'Dips'), false);
  t.w.addEx(); // Fenster ist zu, Eingabe leer
  t.S().addTo = 'gibtsnicht'; t.$('addName').value = 'X'; t.w.addEx();
  assert.equal(t.S().plans.planA.exercises.some(e => e.name === 'X'), false);
});

test('Verwalten: Pläne und Übungen auflisten, Plan wählen, schließen', () => {
  const t = boot();
  t.w.openManage();
  assert.equal(t.$('manm').classList.contains('hidden'), false);
  assert.equal(t.$('planl').children.length, 2);
  assert.match(t.$('msub').textContent, /Plan A \(Standard\)/);
  assert.equal(t.$('manl').querySelectorAll('button[title="Bearbeiten"]').length, 8);
  [...t.$('planl').children][1].querySelectorAll('button')[0].click();
  assert.equal(t.S().me, 'planB');
  assert.match(t.$('msub').textContent, /Plan B/);
  t.S().me = 'weg'; t.w.renderManage();
  assert.equal(t.S().me, t.S().ap);
  t.w.closeManage();
  assert.equal(t.$('manm').classList.contains('hidden'), true);
});

test('Schrittweite, Reihenfolge und Entfernen in der Verwaltung', () => {
  const t = boot();
  t.w.openManage();
  const ex = t.S().plans.planA.exercises;
  const idx = ex.findIndex(e => e.name === 'Brustpresse');
  t.w.openEdit('Brustpresse'); t.$('addStep').value = '5'; t.w.addEx(); assert.equal(ex[idx].step, 5);
  t.w.openEdit('Brustpresse'); t.$('addStep').value = ''; t.w.addEx(); assert.equal(ex[idx].step, undefined);
  t.w.mv(1, -1); assert.equal(ex[0].name, 'Brustpresse');
  t.w.mv(0, -1); assert.equal(ex[0].name, 'Brustpresse'); // am Rand nichts
  t.w.mv(ex.length - 1, 1); assert.equal(ex.at(-1).name, 'Planks');
  t.w.rm(0); assert.equal(ex.length, 8); assert.match(t.$('cm').textContent, /im Verlauf bleiben/);
  t.confirmYes(); assert.equal(t.S().plans.planA.exercises.length, 7);
  t.S().logs = [];
  t.w.rm(0); assert.match(t.$('cm').textContent, /anderen Plänen/);
  t.S().plans.planA.exercises = [ex[0]]; delete t.S().plans.planB;
  t.w.rm(0); assert.match(t.$('cm').textContent, /Stufen und Muskelgruppe verloren/);
  t.confirmYes(); assert.equal(t.S().plans.planA.exercises.length, 0); // Pläne dürfen leer sein
});

test('eigene Schrittweite wirkt beim Plus/Minus im Satz-Fenster', () => {
  const t = boot();
  t.w.openAdd(); t.$('addName').value = 'Kabelzug'; t.$('addStep').value = '1.25'; t.w.addEx();
  t.w.openLog(t.S().plans.planA.exercises.length - 1);
  t.w.adj(0, 'weight', 1);
  assert.equal(t.S().sets[0].weight, 16.25);
  t.w.adj(0, 'weight', -1); t.w.adj(0, 'weight', -1);
  assert.equal(t.S().sets[0].weight, 13.75);
});

test('Plan- und Übungsnamen werden maskiert', () => {
  const t = boot();
  t.S().plans.planA.name = '<b>Fett</b>';
  t.w.renderPlanBar(); t.w.openManage();
  assert.equal(t.$('planbar').querySelector('b'), null);
  assert.equal(t.$('planl').querySelector('b'), null);
  assert.equal(t.errors.length, 0);
});
