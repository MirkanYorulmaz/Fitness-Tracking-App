// Übungskatalog: Daten, Suche, Hinzufügen, Anleitung
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { boot, log, W } = require('./harness');
const K = { L: 'fittrack_logs_v1', P: 'fittrack_plans_v1', X: 'fittrack_exercises_v1' };
const ALL = vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'katalog.js'), 'utf8') + ';JSON.stringify([KATALOG, VIDEOS])');
const [KATALOG, VIDEOS] = JSON.parse(ALL);
const shown = t => [...t.$('catList').querySelectorAll('.card')].map(e => e.querySelector('span').textContent);
const search = (t, q, g = '', e = '') => { t.$('catQ').value = q; t.$('catG').value = g; t.$('catE').value = e; t.ev(t.$('catQ'), 'input'); return shown(t); };
const plan = (t, k = 'planA') => t.S().plans[k].exercises.map(e => e.name);

test('Katalog: jede Übung ist vollständig, IDs und Namen sind eindeutig', () => {
  const groups = ['Brust', 'Rücken', 'Schultern', 'Arme', 'Beine', 'Core', 'Cardio'];
  assert.ok(KATALOG.length >= 897);
  for (const [id, name, en, group, gear, type, muscle, more, ...how] of KATALOG) {
    assert.match(id, /^[\w-]+$/);
    assert.ok([name, en, gear, muscle].every(x => x && x === x.trim()) && typeof more === 'string', id);
    assert.ok(groups.includes(group) && ['weight', 'time'].includes(type), id);
    assert.ok(how.length >= 2 && how.every(h => h.length >= 10 && /[.!]$/.test(h)), id);
  }
  for (const [id, v] of Object.entries(VIDEOS)) assert.ok(KATALOG.some(x => x[0] === id) && /^[\w-]{11}$/.test(v), id);
  for (const i of [0, 1]) assert.equal(new Set(KATALOG.map(x => x[i].toLowerCase())).size, KATALOG.length);
});

test('Katalog öffnet sich im Training und zeigt zuerst 40 Übungen, weitere auf Wunsch', () => {
  const t = boot();
  t.$('tab-training').querySelector('.dash').click();
  assert.equal(t.$('catm').classList.contains('hidden'), false);
  assert.match(t.$('catSub').textContent, /Plan A/);
  assert.equal(shown(t).length, 40);
  assert.equal(shown(t)[0], 'Beinpresse');
  t.$('catList').querySelector('.dash').click();
  assert.equal(shown(t).length, 80);
  assert.equal(t.$('catCount').textContent, KATALOG.length + ' Übungen');
});

test('Suche kennt Mehrzahl, Umlaute, englische Namen und Muskeln, Filter grenzen ein', () => {
  const t = boot(); t.w.openCat();
  assert.ok(search(t, 'Klimmzüge').includes('Klimmzug'));
  assert.ok(search(t, 'kniebeugen')[0].startsWith('Kniebeuge'));
  assert.ok(search(t, 'pull up').includes('Klimmzug'));
  assert.ok(search(t, 'gesaess').length === 0 && search(t, 'Gesäß').includes('Hip Thrust mit Langhantel'));
  assert.deepEqual(search(t, 'Goblet'), ['Goblet Squat']);
  assert.equal(t.$('catCount').textContent, '1 Übung');
  const by = (g, e) => KATALOG.filter(x => (!g || x[3] === g) && (!e || x[4] === e)).length;
  search(t, '', 'Brust', 'Kabelzug');
  assert.equal(t.$('catCount').textContent, by('Brust', 'Kabelzug') + ' Übungen');
  search(t, 'xyz');
  assert.match(t.$('catList').textContent, /Nichts gefunden/);
});

test('Hinzufügen übernimmt Gruppe und Typ, geht nur einmal und übersteht den Neustart', () => {
  const t = boot(); t.w.openCat(); search(t, 'Goblet');
  t.$('catList').querySelector('[aria-label="Goblet Squat hinzufügen"]').click();
  assert.equal(plan(t).at(-1), 'Goblet Squat');
  assert.ok(t.$('catList').querySelector('[aria-label="Schon im Plan"]'));
  t.w.addCat('Goblet_Squat');
  assert.equal(plan(t).filter(n => n === 'Goblet Squat').length, 1);
  const again = boot({ storage: { [K.L]: t.store(K.L), [K.P]: t.store(K.P), [K.X]: t.store(K.X) } });
  const e = again.S().plans.planA.exercises.at(-1);
  assert.deepEqual([e.name, e.group, e.type, e.kat], ['Goblet Squat', 'Beine', 'weight', 'Goblet_Squat']);
});

test('vorhandene Übungen werden erkannt, auch unter altem oder eigenem Namen', () => {
  const t = boot(); t.w.openCat('planB');
  search(t, 'Facepulls');
  assert.equal(t.$('catList').querySelector('[aria-label="Schon im Plan"]'), null);
  const old = t.S().ex.find(e => e.name === 'Facepulls');
  t.w.addCat('Face_Pull');
  assert.equal(t.S().plans.planB.exercises.at(-1), old);
  // „Rudern“ heißt im Katalog anders
  t.w.addCat('Seated_Cable_Rows');
  assert.equal(plan(t, 'planB').at(-1), 'Rudern');
  // nach dem Umbenennen bleibt die Anleitung
  t.w.openEdit('Latzug'); t.$('addName').value = 'Mein Zug'; t.w.addEx();
  assert.equal(t.x("katOf(exBy('Mein Zug')).name"), 'Latzug');
  t.w.openEdit('Mein Zug'); t.$('addName').value = 'Klimmzug'; t.w.addEx();
  assert.equal(t.x("katOf(exBy('Klimmzug')).id"), 'Pullups');
});

test('Anleitung zeigt Schritte und Videolinks, Hinzufügen klappt auch von dort', () => {
  const t = boot(); t.w.openCat(); search(t, 'Trizepsdrücken mit Seil');
  t.$('catList').querySelector('.card button').click();
  assert.equal(t.$('infoTitle').textContent, 'Trizepsdrücken mit Seil');
  assert.equal(t.$('infoBody').querySelectorAll('li').length, 3);
  const links = [...t.$('infoBody').querySelectorAll('a')];
  assert.equal(links.shift().href, 'https://www.youtube.com/watch?v=' + VIDEOS['Triceps_Pushdown_-_Rope_Attachment']);
  assert.deepEqual(links.map(a => new URL(a.href).searchParams.get('search_query')), ['Trizepsdrücken mit Seil richtige Ausführung', 'Triceps Pushdown - Rope Attachment exercise proper form']);
  assert.ok(links.every(a => a.href.startsWith('https://www.youtube.com/') && a.target === '_blank' && a.rel.includes('noreferrer')));
  t.$('infoAdd').click();
  assert.equal(plan(t).at(-1), 'Trizepsdrücken mit Seil');
  // ohne festes Video bleibt die Suche
  t.w.openInfo(t.x("CAT.find(c=>c.id==='Arnold_Dumbbell_Press')"), '', true);
  assert.equal(t.$('infoBody').querySelectorAll('a').length, 2);
  assert.match(t.$('infoBody').textContent, /Öffnet die Suche bei YouTube/);
  t.w.closeInfo();
  assert.ok(t.$('infom').classList.contains('hidden'));
  t.$('catList').querySelector('.card button').click();
  assert.equal(t.$('infoAdd').disabled, true);
});

test('Anleitung im Satz-Fenster: Katalogübung und eigene Übung', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-01', 'Omas <b>Spezial', [W(5, 10)])] } });
  const open = () => [...t.$('logm').querySelectorAll('button')].find(b => b.textContent === 'Anleitung').click();
  t.w.openLog(0); open();
  assert.equal(t.$('infoTitle').textContent, 'Beinpresse');
  assert.ok(t.$('infoAdd').classList.contains('hidden'));
  t.w.closeInfo(); t.w.closeLog();
  t.w.openAdd(); t.$('addName').value = 'Omas <b>Spezial'; t.w.addEx();
  t.w.openLog(8); open();
  assert.match(t.$('infoBody').textContent, /keine Anleitung/);
  assert.equal(t.$('infoBody').querySelectorAll('a').length, 1);
  assert.equal(t.$('infoTitle').querySelector('b'), null);
});

test('eigene Übung übernimmt den Suchtext, Verwaltung und Zurück-Taste', () => {
  const t = boot(); t.w.openManage(); t.$('manl').querySelectorAll('button[onclick^=openCat]')[0].click();
  t.w.addCat('Goblet_Squat');
  assert.match(t.$('manl').textContent, /Goblet Squat/);
  t.w.openInfo(t.x('CAT[0]'), '', true);
  t.w.closeTop(); assert.ok(t.$('infom').classList.contains('hidden') && !t.$('catm').classList.contains('hidden'));
  search(t, ' Omas Spezial ');
  t.w.ownEx();
  assert.ok(t.$('catm').classList.contains('hidden'));
  assert.equal(t.$('addName').value, 'Omas Spezial');
  t.$('addm').classList.add('hidden');
  t.w.openCat(); t.w.closeTop(); assert.ok(t.$('catm').classList.contains('hidden'));
});

test('erste Sätze passen zur Art der Übung', () => {
  const t = boot(), first = id => { t.w.openCat(); t.w.addCat(id); t.w.closeCat(); t.w.openLog(t.S().plans.planA.exercises.length - 1); return t.plain(t.S().sets); };
  assert.deepEqual(first('Pushups').map(s => s.weight), [0, 0, 0]);
  assert.deepEqual(first('Running_Treadmill'), [{ seconds: 600 }]);
  assert.deepEqual(first('Childs_Pose').map(s => s.seconds), [20, 20, 20]);
  assert.deepEqual(first('Side_Bridge').map(s => s.seconds), [45, 45, 45]);
  assert.deepEqual(first('Goblet_Squat').map(s => s.weight), [15, 20, 25]);
});

test('unbekannte Katalog-ID aus einem Backup wird verworfen', () => {
  const t = boot({ storage: { [K.X]: [{ id: 'a1', name: 'Dips', kat: "x');alert(1)//" }], [K.L]: [{ ...log('2026-12-01', 'Dips', [W(0, 10)]), exId: 'a1' }] } });
  assert.equal('kat' in t.S().ex.find(e => e.name === 'Dips'), false);
});
