// Jede Änderung muss einen Neustart der App überstehen
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const L = 'fittrack_logs_v1', C = 'fittrack_cards_v1';
const today = '2026-12-14';
// Startet die App neu, nur mit dem, was wirklich gespeichert wurde
const restart = t => boot({ storage: Object.fromEntries(Object.keys(t.w.localStorage).map(k => [k, t.w.localStorage.getItem(k)])) });
const names = (t, k = 'planA') => t.plain(t.S().plans[k].exercises.map(e => e.name));
const change = (t, id, v) => { t.$(id).value = v; t.ev(t.$(id), 'change'); };

test('Neustart: Reihenfolge und Entfernen im Plan bleiben', () => {
  const t = boot();
  t.w.openManage(); t.w.mv(0, 1);
  assert.deepEqual(names(restart(t)).slice(0, 2), ['Brustpresse', 'Beinpresse']);
  t.w.rm(0); t.confirmYes();
  const a = names(restart(t));
  assert.equal(a.length, 7);
  assert.equal(a.includes('Brustpresse'), false);
  assert.ok(names(restart(t), 'planB').includes('Brustpresse'));   // nur aus diesem Plan
});

test('Neustart: im Satz-Fenster aus dem Plan entfernte Übung bleibt entfernt, ihr Verlauf erhalten', () => {
  const t = boot(), n = t.S().logs.filter(l => l.exercise === 'Beinpresse').length;
  t.w.openLog(0); t.w.removeFromPlan(); t.confirmYes();
  const again = restart(t);
  assert.equal(names(again).includes('Beinpresse'), false);
  assert.equal(again.S().logs.filter(l => l.exercise === 'Beinpresse').length, n);
});

test('Neustart: zurückgesetzte und abgewählte Übungen bleiben offen', () => {
  const t = boot({ storage: { [L]: [log(today, 'Beinpresse', [W(45, 12)]), log(today, 'Latzug', [W(30, 12)]), log('2026-12-10', 'Latzug', [W(25, 12)])] } });
  t.w.resetDone(0); t.confirmYes();
  assert.deepEqual(restart(t).plain(restart(t).S().logs.map(l => l.exercise)), ['Latzug', 'Latzug']);
  t.w.openLog(2); t.w.allNone(); t.w.closeLog();
  const again = restart(t);
  assert.deepEqual(again.plain(again.S().logs.map(l => l.date)), ['2026-12-10']);
  assert.equal(again.$('ptext').textContent, '0 von 8 geschafft');
});

test('Neustart: „Alles löschen“ entfernt auch die Aufwärm-Haken', () => {
  const t = boot();
  t.$('warm').checked = true; t.w.toggleWarm();
  assert.equal(restart(t).$('warm').checked, true);
  t.w.clearAll(); t.confirmYes();
  const again = restart(t);
  assert.equal(again.S().logs.length, 0);
  assert.equal(again.$('warm').checked, false);
});

test('Neustart: Import mit Plänen und Aufwärmen bleibt vollständig erhalten', async () => {
  const src = boot({ storage: { [L]: [log(today, 'Rudern', [W(30, 12)], { note: 'fest' })] } });
  src.w.addPlan(); const k = src.S().me; src.w.planName(k, 'Beintag');
  src.w.toggleWarm(); src.$('warm').checked = true; src.w.toggleWarm();
  await src.w.exportJSON();
  const t = boot(), input = { files: [new t.w.File([src.w.__blobs[0].parts[0]], 'b.json')], value: 'x' };
  t.w.importJSON({ target: input });
  for (let i = 0; i < 100 && input.value; i++) await new Promise(r => setTimeout(r, 10));
  t.confirmYes();
  const again = restart(t);
  assert.deepEqual(again.plain(again.S().logs), src.plain(src.S().logs));
  assert.deepEqual(again.plain(again.S().plans), src.plain(src.S().plans));
  assert.deepEqual(again.plain(again.S().warm), { [today]: true });
});

test('Neustart: Diagramme bleiben entfernt, eingestellt und nach dem Umbenennen zugeordnet', () => {
  const t = boot({ storage: { [C]: [{ id: 'c1', kind: 'chart', ex: 'Rudern', tf: '3m', met: 'maxW' }, { id: 'c2', kind: 'chart', ex: 'Latzug', tf: 'all', met: 'maxW' }, { id: 'freq', kind: 'freq' }] } });
  const cards = () => { const a = restart(t); a.w.tab('analytics'); return a.plain(a.S().cards); };
  t.w.tab('analytics');
  t.w.openSet('c1'); t.w.setM('maxW', false);
  assert.equal(cards()[0].mets.includes('maxW'), false);
  t.w.applyDefault();
  assert.equal(cards()[0].mets, undefined);
  assert.equal(cards()[0].tf, 'all');
  t.w.openEdit('Rudern'); t.$('addName').value = 'Rudern eng'; t.w.addEx();
  assert.equal(cards()[0].ex, 'Rudern eng');
  t.w.delCard('c2');
  assert.deepEqual(cards().map(c => c.id), ['c1', 'freq']);
});

test('Nachgetragene Einträge stehen im Verlauf, im TXT-Export und im Diagramm nach Datum', async () => {
  const t = boot({ storage: { [L]: [log('2026-12-10', 'Rudern', [W(30, 10)])] } });
  for (const [date, kg] of [['2026-12-14', 35], ['2026-12-05', 28]]) {   // der älteste Tag wird zuletzt erfasst
    change(t, 'dateIn', date);
    t.w.openLog(3); t.w.setv(0, 'weight', kg); t.w.allDone(); t.w.closeLog();
  }
  t.w.tab('history');
  assert.deepEqual([...t.$('hist').children].map(c => c.querySelector('h2').textContent), ['Heute', 'Donnerstag, 10. Dezember', 'Samstag, 5. Dezember']);
  await t.w.exportTXT();
  assert.deepEqual(t.w.__blobs.at(-1).parts[0].match(/=== \S+/g), ['=== 14.12.2026', '=== 10.12.2026', '=== 05.12.2026']);
  t.w.tab('analytics');
  const c = t.Chart.instances.at(-1).cfg.data;
  assert.deepEqual(t.plain(c.labels), ['05.12.', '10.12.', '14.12.']);
  assert.deepEqual(t.plain(c.datasets[0].data), [28, 30, 35]);
});
