// Profil: Name, Körpergewicht, Einheit kg/lb
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const U = 'fittrack_profile_v1', L = 'fittrack_logs_v1', P = 'fittrack_plans_v1';
const lb = (storage = {}) => boot({ storage: { [U]: { name: '', weight: 0, unit: 'lb' }, ...storage } });
const set = (t, id, v, ev = 'input') => { t.$(id).value = v; t.ev(t.$(id), ev); };

test('Profil anlegen, ändern und nach dem Neustart laden', () => {
  const t = boot();
  assert.ok(t.$('profBtn').querySelector('svg'));
  t.$('profBtn').click();
  t.$('tab-look').querySelector('[onclick="openProf()"]').click();
  assert.equal(t.$('profm').classList.contains('hidden'), false);
  assert.equal(t.$('profWeight').value, '');
  set(t, 'profName', '  mira '); set(t, 'profWeight', '80.5'); t.w.saveProf();
  assert.equal(t.$('profBtn').textContent, 'M');
  assert.deepEqual(t.store(U), { name: 'mira', weight: 80.5, unit: 'kg' });
  const again = boot({ storage: { [U]: t.store(U) } });
  again.w.openProf();
  assert.equal(again.$('profWeight').value, '80.5');
  // Einheit wechseln rechnet um, hin und zurück ohne Verlust
  set(again, 'profUnit', 'lb', 'change');
  assert.equal(again.$('profWeight').value, '177.47');
  again.w.saveProf(); again.w.openProf(); again.w.saveProf();
  assert.deepEqual(again.store(U), { name: 'mira', weight: 80.5, unit: 'lb' });
});

test('kaputtes Profil fällt auf Standard zurück', () => {
  for (const v of ['junk', '5', '{"name":7,"weight":"x","unit":"stone"}'])
    assert.deepEqual(boot({ storage: { [U]: v } }).plain(boot({ storage: { [U]: v } }).S().prof), { name: '', weight: 0, unit: 'kg' });
});

test('Wechsel der Einheit ändert nur die Anzeige, nicht die Einträge', () => {
  const t = boot(), before = t.store(L);
  t.w.openProf(); set(t, 'profUnit', 'lb', 'change'); t.w.saveProf();
  assert.match(t.$('list').textContent, /99,21 · .* lb/); // 45 kg
  assert.doesNotMatch(t.$('list').textContent, /\d kg/);
  assert.deepEqual(t.store(L), before);
});

test('Pfund: freie Eingabe und Stufen ohne Rundungsfehler', () => {
  const t = lb({ [L]: [] });
  t.w.openLog(1); // Brustpresse, Standardschritt 5 lb
  const v = () => +t.$('entry').querySelector('.font-num').textContent.replace(',', '.');
  assert.equal(v(), 30);
  t.w.setv(0, 'weight', '45'); assert.equal(v(), 45);
  for (let i = 0; i < 10; i++) t.w.adj(0, 'weight', 1);
  assert.equal(v(), 95);
  t.w.tog(0);
  assert.ok(Math.abs(t.store(L)[0].sets[0].weight - 43.0913) < 1e-3);
  t.w.openEdit('Brustpresse');
  assert.equal(t.$('addm').querySelector('[data-unit]').textContent, 'lb');
  t.$('addMode').value = 'list'; t.$('addList').value = '10 45 100'; t.w.addModeChg();
  assert.match(t.$('addPrev').textContent, /10 · 45 · 100 lb/);
  t.w.addEx();
  t.w.adj(0, 'weight', 1); assert.equal(v(), 100);
  t.w.adj(0, 'weight', 1); assert.equal(v(), 100);
  t.w.adj(0, 'weight', -1); assert.equal(v(), 45);
});

test('Bearbeiten in Pfund verändert unberührte Stufen nicht', () => {
  const t = lb();
  t.w.openEdit('Beinpresse');
  assert.equal(t.$('addStep').value, '17.64');
  assert.match(t.$('addPrev').textContent, /81,57 · 99,21/); // genau 37 und 45 kg
  t.$('addName').value = 'Presse'; t.w.addEx();
  const e = t.store(P).planA.exercises[0];
  assert.deepEqual([e.name, e.step, e.min, e.max], ['Presse', 8, 5, 245]);
  t.w.openEdit('Presse'); t.$('addMin').value = '45'; t.$('addMax').value = '100'; t.$('addStep').value = ''; t.w.addEx();
  t.w.openManage();
  assert.match(t.$('manl').textContent, /5-lb-Schritte ab 45 lb bis 100 lb/);
});

test('Diagramme rechnen in der gewählten Einheit', () => {
  const t = lb({ [L]: [log('2026-12-10', 'Beinpresse', [W(45.3592, 10)])] });
  t.w.tab('analytics');
  const val = () => t.Chart.instances.at(-1).cfg.data.datasets[0].data[0];
  assert.equal(val(), 100);
  assert.match(t.$('cards').textContent, /100 lb/);
  t.w.cardSet('c1', 'met', 'vol'); assert.equal(val(), 1000);
  const ctx = { dataset: { label: 'V' }, parsed: { y: 1 } };
  assert.equal(t.Chart.instances.at(-1).cfg.options.plugins.tooltip.callbacks.label(ctx), 'V: 1 lb');
});

test('Profil steckt im Backup und wird beim Import übernommen', async () => {
  const t = boot({ storage: { [U]: { name: '<b>Mira', weight: 70, unit: 'lb' } } });
  await t.w.exportJSON(); await t.w.exportTXT();
  const [json, txt] = t.w.__blobs.map(b => b.parts[0]);
  assert.match(txt, /Name: <b>Mira/);
  const f = boot(), load = d => { f.w.FileReader = class { readAsText(x) { this.onload({ target: { result: x } }); } }; f.w.importJSON({ target: { files: [d] } }); f.confirmYes(); };
  load(json);
  assert.deepEqual(f.store(U), { name: '<b>Mira', weight: 70, unit: 'lb' });
  assert.equal(f.$('profBtn').textContent, '<');
  load(JSON.stringify({ logs: [] })); // älteres Backup ohne Profil
  assert.equal(f.S().prof.unit, 'lb');
});

test('kg-Stufen bleiben beim Trainieren in Pfund genau, Pfund-Werte in kg lesbar', () => {
  const t = lb();
  let w = 5; for (let i = 0; i < 6; i++) w = t.call('stepW', 'Latzug', w, 1);
  assert.equal(w, 35);
  assert.equal(t.call('stepW', 'Beinpresse', 29.0002, 1), 37);
  const k = boot();
  assert.equal(k.call('sum', { type: 'weight', sets: [W(20.4117, 5)] }), '20.41kg (5 Wdh)');
});
