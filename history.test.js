const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const K = { L: 'fittrack_logs_v1', P: 'fittrack_plans_v1', W: 'fittrack_warmups_v1' };
const logs = () => [
  log('2026-12-14', 'Rudern', [W(25, 12), W(30, 10)], { note: 'neue <Ausführung>' }),
  log('2026-12-14', 'Latzug', [W(30, 12)]),
  log('2026-12-10', 'Rudern', [W(20, 10)]),
  log('2026-12-10', 'Planks', [{ seconds: 50, done: true }, { seconds: 45, done: true }], { type: 'time' })
];
const hist = t => { t.w.tab('history'); return t; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const file = (t, text) => ({ target: { files: [new t.w.File([text], 'b.json')], value: 'x' } });

test('Verlauf: nach Datum gruppiert, neueste zuerst, mit Notiz und Aufwärmen', () => {
  const t = hist(boot({ storage: { [K.L]: logs(), [K.W]: { '2026-12-14': true } } }));
  const cards = [...t.$('hist').children];
  assert.equal(cards.length, 2);
  assert.match(cards[0].textContent, /14\.12\.2026/);
  assert.match(cards[0].textContent, /✓ Aufwärmen/);
  assert.match(cards[0].textContent, /25kg → 30kg \(12\/10 Wdh\)/);
  assert.match(cards[0].textContent, /neue <Ausführung>/);
  assert.equal(cards[0].querySelector('Ausführung'), null);              // Notiz wird maskiert
  assert.match(cards[1].textContent, /50s · 45s/);
  assert.doesNotMatch(cards[1].textContent, /Aufwärmen/);
});

test('Verlauf: Filter nach Übung und leerer Zustand', () => {
  const t = hist(boot({ storage: { [K.L]: logs() } }));
  const opts = [...t.$('hf').options].map(o => o.textContent);
  assert.equal(opts[0], 'Alle Übungen');
  assert.ok(opts.includes('Rudern') && opts.includes('Kurzhantel rudern'));   // auch Übungen ohne Daten aus den Plänen
  t.$('hf').value = 'Rudern'; t.ev(t.$('hf'), 'change');
  assert.equal(t.$('hist').children.length, 2);
  assert.doesNotMatch(t.$('hist').textContent, /Latzug/);
  t.w.tab('training'); t.w.tab('history');
  assert.equal(t.$('hf').value, 'Rudern');                                   // Auswahl bleibt erhalten
  t.$('hf').value = 'Facepulls'; t.w.history_();
  assert.match(t.$('hist').textContent, /Noch keine Einträge/);
});

test('Verlauf: Eintrag löschen mit Rückfrage', () => {
  const t = hist(boot({ storage: { [K.L]: logs() } }));
  const before = t.S().logs.length;
  t.$('hist').querySelector('button').click();
  assert.equal(t.$('conf').classList.contains('hidden'), false);
  t.$('conf').querySelectorAll('button')[0].click();                          // Abbrechen
  assert.equal(t.S().logs.length, before);
  t.$('hist').querySelector('button').click(); t.confirmYes();
  assert.equal(t.S().logs.length, before - 1);
  assert.equal(t.store(K.L).length, before - 1);
  assert.ok(t.toasts().some(m => /Eintrag gelöscht/.test(m)));
});

test('JSON-Export enthält Einträge, Pläne und Aufwärmen', async () => {
  const t = boot({ storage: { [K.L]: logs(), [K.W]: { '2026-12-14': true } } });
  await t.w.exportJSON();
  const blob = t.w.__blobs.at(-1);
  assert.equal(blob.type, 'application/json');
  const p = JSON.parse(blob.parts[0]);
  assert.equal(p.app, 'FitTrack Pro');
  assert.equal(p.logs.length, 4);
  assert.ok(p.plans.planA && p.plans.planB);
  assert.equal(p.warmups['2026-12-14'], true);
  assert.equal(t.w.__clicks.at(-1).download, 'workout-backup-2026-12-14.json');
  assert.ok(t.toasts().some(m => /JSON erstellt/.test(m)));
  t.T.runTimeouts();
});

test('TXT-Export: lesbarer Verlauf', async () => {
  const t = boot({ storage: { [K.L]: logs(), [K.W]: { '2026-12-14': true } } });
  await t.w.exportTXT();
  const txt = t.w.__blobs.at(-1).parts[0];
  assert.match(txt, /FitTrack Pro – Trainingsverlauf/);
  assert.match(txt, /Export: 14\.12\.2026/);
  assert.match(txt, /=== 14\.12\.2026 \[Aufwärmen Schultern ✓\] ===/);
  assert.match(txt, /- Rudern: 25kg → 30kg \(12\/10 Wdh\) \| Notiz: neue <Ausführung>/);
  assert.match(txt, /=== 10\.12\.2026 ===/);
  assert.match(txt, /- Planks: 50s · 45s/);
  assert.ok(txt.indexOf('14.12.2026') < txt.indexOf('10.12.2026'));
  assert.equal(t.w.__clicks.at(-1).download, 'workout-verlauf-2026-12-14.txt');
});

test('Export in der Android-App ohne Zugriff auf Ordner: teilen, Erfolg nur bei Erfolg melden', async () => {
  const t = boot(), calls = [];
  let fail = null;
  t.w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { writeFile: async o => { if (o.directory !== 'CACHE') throw new Error('kein Zugriff'); calls.push(o); return { uri: 'file:///cache/' + o.path }; } },
    Share: { share: async o => { if (fail) throw new Error(fail); calls.push(o); } }
  } };
  await t.w.exportJSON();
  assert.equal(calls[0].path, 'workout-backup-2026-12-14.json');
  assert.equal(calls[0].directory, 'CACHE');
  assert.equal(JSON.parse(calls[0].data).app, 'FitTrack Pro');
  assert.deepEqual(t.plain(calls[1].files), ['file:///cache/workout-backup-2026-12-14.json']);
  assert.equal(t.w.__clicks.length, 0);
  assert.ok(t.toasts().some(m => /Backup als JSON erstellt/.test(m)));
  fail = 'Share canceled'; await t.w.exportTXT();
  fail = 'kaputt'; await t.w.exportTXT();
  assert.ok(t.toasts().some(m => /Export abgebrochen/.test(m)));
  assert.ok(t.toasts().some(m => /Export fehlgeschlagen/.test(m)));
  assert.ok(!t.toasts().some(m => /TXT-Datei erstellt/.test(m)));
});

test('Export in der Android-App speichert in Downloads, ersatzweise in Dokumente', async () => {
  const t = boot(), files = {}, shared = [];
  let blocked = [], size = null;
  t.w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: {
      writeFile: async o => { if (blocked.includes(o.directory)) throw new Error('kein Zugriff'); files[o.directory + ':' + o.path] = o.data; return { uri: 'file:///' + o.path }; },
      stat: async o => ({ size: size ?? files[o.directory + ':' + o.path].length })
    },
    Share: { share: async o => { shared.push(o); } }
  } };
  await t.w.exportJSON();
  const [name] = Object.keys(files);
  assert.match(name, /^EXTERNAL_STORAGE:Download\/workout-backup-2026-12-14-\d{6}\.json$/);
  assert.equal(JSON.parse(files[name]).app, 'FitTrack Pro');
  assert.ok(t.toasts().some(m => /Backup in „Downloads“ gespeichert/.test(m)));
  blocked = ['EXTERNAL_STORAGE'];
  await t.w.exportTXT();
  assert.ok(Object.keys(files).some(f => /^DOCUMENTS:workout-verlauf-.*\.txt$/.test(f)));
  assert.ok(t.toasts().some(m => /TXT-Datei in „Dokumente“ gespeichert/.test(m)));
  assert.equal(shared.length, 0);
  size = 0; blocked = [];                                  // leere Datei gilt nicht als gespeichert
  await t.w.exportJSON();
  assert.equal(shared.length, 1);
});

test('JSON-Import: gültige Datei ersetzt die Daten', async () => {
  const t = hist(boot());
  const payload = { logs: logs(), plans: { planA: { name: 'Neu A', exercises: [] }, planB: { name: 'Neu B', exercises: [] } }, warmups: { '2026-12-14': true } };
  const input = file(t, JSON.stringify(payload));
  t.w.importJSON(input);
  await wait(60); t.confirmYes();
  assert.equal(t.S().logs.length, 4);
  assert.equal(t.S().plans.planA.name, 'Neu A');
  assert.equal(t.S().warm['2026-12-14'], true);
  assert.equal(t.store(K.L).length, 4);
  assert.ok(t.toasts().some(m => /4 Einträge importiert/.test(m)));
  assert.equal(input.target.value, '');
  assert.equal(t.$('hist').children.length, 2);
});

test('JSON-Import: nur Einträge, Pläne bleiben', async () => {
  const t = boot();
  t.w.importJSON(file(t, JSON.stringify({ logs: logs() })));
  await wait(60); t.confirmYes();
  assert.equal(t.S().plans.planA.name, 'Plan A (Standard)');
});

test('JSON-Import: eigene Pläne ohne planA und planB werden übernommen', async () => {
  const t = boot();
  t.w.importJSON(file(t, JSON.stringify({ logs: logs(), plans: { mein: { name: 'Mein Plan', exercises: [] }, kaputt: null } })));
  await wait(60); t.confirmYes();
  assert.deepEqual(Object.keys(t.S().plans), ['mein']);
  assert.equal(t.S().ap, 'mein');
  assert.match(t.$('planbar').textContent, /Mein Plan/);
});

test('JSON-Import: ungültige Dateien und fehlende Auswahl', async () => {
  const t = boot();
  const n = t.S().logs.length;
  t.w.importJSON(file(t, 'das ist kein json'));
  await wait(60);
  assert.ok(t.toasts().some(m => /Ungültige JSON-Datei/.test(m)));
  t.w.importJSON(file(t, JSON.stringify({ foo: 1 })));
  await wait(60);
  assert.equal(t.S().logs.length, n);
  assert.equal(t.w.importJSON({ target: { files: [] } }), undefined);
});

test('Backup sichert Diagramme, Standardwerte, aktiven Plan und Pausenzeit', async () => {
  const a = boot();
  a.w.tab('analytics'); a.w.addCard(); a.w.cardSet('c1', 'tf', '3m'); a.w.openSet('c1'); a.w.saveDefault();
  a.w.switchPlan('planB'); a.w.preset(120); a.w.exportJSON();
  const text = a.w.__blobs[0].parts[0], b = boot();
  b.w.importJSON(file(b, text));
  await wait(60); b.confirmYes();
  b.w.tab('analytics');
  assert.deepEqual(b.plain(b.S().cards), a.plain(a.S().cards));
  assert.equal(b.S().def.chart.tf, '3m');
  assert.equal(b.S().ap, 'planB');
  assert.equal(b.$('ttext').textContent, '02:00');
});

test('Backup: ungültige Einstellungen werden übergangen', async () => {
  const t = boot();
  t.w.importJSON(file(t, JSON.stringify({ logs: logs(), settings: { activePlan: 'weg', restSeconds: 'x', cards: [null, { id: 'c1', kind: 'chart', ex: 'Rudern', tf: 'nie' }, { id: 'f', kind: 'freq', weeks: 1e9 }], defaults: { chart: { mets: 5 } } } })));
  await wait(60); t.confirmYes();
  t.w.tab('analytics');
  assert.equal(t.S().ap, 'planA');
  assert.equal(t.app.tSec, 90);
  assert.deepEqual(t.plain(t.S().cards.map(c => c.kind)), ['chart', 'freq']);
  assert.deepEqual(t.plain(t.S().def), {});
});

test('Backup: "constructor" gilt nicht als aktiver Plan', async () => {
  const t = boot();
  t.w.importJSON(file(t, JSON.stringify({ logs: logs(), settings: { activePlan: 'constructor' } })));
  await wait(60); t.confirmYes();
  assert.equal(t.S().ap, 'planA');
  assert.equal(t.errors.length, 0);
});

test('JSON-Import: Datei mit ungültigen Einträgen ändert nichts', async () => {
  const good = { date: '2026-12-10', exercise: 'Rudern', sets: [] };
  for (const bad of [{}, null, { ...good, date: undefined }, { ...good, date: '10.12.2026' }, { ...good, date: '2026-99-99' }, { ...good, date: '2026-02-30' }, { ...good, exercise: ' ' }]) {
    const t = boot(), before = t.plain(t.S().logs);
    t.w.importJSON(file(t, JSON.stringify({ logs: [good, bad] })));
    await wait(30);
    assert.deepEqual(t.plain(t.S().logs), before);
    assert.ok(t.toasts().some(m => /Ungültige JSON-Datei/.test(m)));
  }
});

test('JSON-Import: fehlende Sätze und unsichere IDs werden bereinigt', async () => {
  const t = hist(boot());
  t.w.importJSON(file(t, JSON.stringify({
    logs: [{ id: "x');alert(1)//", date: '2026-12-10', exercise: 'Rudern' }],
    plans: { "k')": { name: 'böse', exercises: [] }, gut: { exercises: [null, { name: 'Rudern', type: 'weight' }] } }
  })));
  await wait(60); t.confirmYes();
  assert.match(t.S().logs[0].id, /^log_\d+_0$/);
  assert.deepEqual(t.plain(t.S().logs[0].sets), []);
  const id = t.S().plans.gut.exercises[0].id;
  assert.deepEqual(t.plain(t.S().plans), { gut: { name: 'Plan', exercises: [{ id, name: 'Rudern', type: 'weight', group: 'Rücken' }] } });
  assert.equal(t.$('hist').children.length, 1);
});

test('JSON-Import: Zahlenfelder nehmen nur Zahlen an', async () => {
  const t = boot(), evil = '"><img src=x onerror=alert(1)>';
  t.w.importJSON(file(t, JSON.stringify({
    logs: [
      { date: '2026-12-14', exercise: 'Rudern', type: 'weight', sets: [{ weight: evil, reps: evil, done: true, extra: evil }, { weight: '12,5', reps: 8, done: true }, { weight: -5, reps: [evil] }] },
      { date: '2026-12-14', exercise: 'Planks', type: 'time', sets: [{ seconds: evil, done: true }, { seconds: 40, done: true }] }
    ],
    plans: { planA: { name: 'A', exercises: [{ name: 'Rudern 2', type: 'weight', step: evil }, { name: 'Curls', type: 'weight', step: 1.25 }, { name: 'Rudern', type: 'weight' }, { name: 'Planks', type: 'time' }] } }
  })));
  await wait(60); t.confirmYes();
  assert.deepEqual(t.plain(t.S().logs.map(l => l.sets)), [
    [{ done: true, weight: 0, reps: 0 }, { done: true, weight: 12.5, reps: 8 }, { done: false, weight: 0, reps: 0 }],
    [{ done: true, seconds: 0 }, { done: true, seconds: 40 }]
  ]);
  assert.deepEqual(t.plain(t.S().plans.planA.exercises.map(e => e.step ?? null)), [null, 1.25, null, null]);
});

test('Bereits gespeicherte unsichere Werte werden maskiert angezeigt', () => {
  const evil = '"><img src=x>';
  const t = boot({ storage: {
    [K.L]: [{ id: 'a', date: '2026-12-14', exercise: 'Curls', type: 'weight', sets: [{ weight: evil, reps: evil, done: true }] }, { id: 'b', date: '2026-12-14', exercise: 'Planks', type: 'time', sets: [{ seconds: evil, done: true }] }],
    fittrack_plans_v1: { planA: { name: 'A', exercises: [{ name: 'Curls', type: 'weight', step: evil }, { name: 'Planks', type: 'time' }] } }
  } });
  t.w.openLog(0); assert.equal(t.$('sets').querySelector('img'), null);
  t.w.openLog(1); assert.equal(t.$('sets').querySelector('img'), null);
  t.w.openManage(); assert.equal(t.$('manl').querySelector('img'), null);
});

test('Beispieldaten wiederherstellen und alles löschen (mit Rückfrage)', () => {
  const t = hist(boot({ storage: { [K.L]: logs() } }));
  t.w.resetSeed(); t.confirmYes();
  assert.equal(t.S().logs.length, t.x('seed()').length);
  assert.equal(t.S().plans.planA.name, 'Plan A (Standard)');
  assert.ok(t.toasts().some(m => /Beispieldaten geladen/.test(m)));
  t.S().warm = { x: true };
  t.w.clearAll(); t.confirmYes();
  assert.equal(t.S().logs.length, 0);
  assert.deepEqual(t.plain(t.S().warm), {});
  assert.equal(t.store(K.L).length, 0);
  assert.match(t.$('hist').textContent, /Noch keine Einträge/);
});

test('Beispieldaten laden lässt eigene Pläne unverändert', () => {
  const t = hist(boot());
  t.w.addPlan();
  const before = t.plain(t.S().plans);
  t.w.resetSeed(); t.confirmYes();
  assert.deepEqual(t.plain(t.S().plans), before);
});

test('JSON-Import: fragt vor dem Ersetzen nach und ändert beim Abbrechen nichts', async () => {
  const t = boot(), before = t.plain(t.S().logs);
  t.w.importJSON(file(t, JSON.stringify({ logs: [] })));
  await wait(60);
  assert.equal(t.$('conf').classList.contains('hidden'), false);
  assert.ok(t.$('cm').textContent.includes('Vorhandene Einträge: ' + before.length + '. Einträge im Backup: 0.'));
  t.$('conf').querySelector('button').click();
  assert.deepEqual(t.plain(t.S().logs), before);
  assert.deepEqual(t.store(K.L).length, before.length);
});

test('Backup: doppelte Diagramm-IDs und ungültiger Standardzeitraum werden korrigiert', async () => {
  const chart = (id, ex, tf = 'all') => ({ id, kind: 'chart', ex, tf, met: 'maxW' });
  const cards = [chart('c1', 'Rudern'), chart('c1', 'Latzug'), { id: 'freq', kind: 'freq' }, { id: 'f2', kind: 'freq' }], defaults = { chart: { tf: 'nie' } };
  const check = t => {
    t.w.tab('analytics');
    assert.deepEqual(t.plain(t.S().cards.map(c => c.ex || c.kind)), ['Rudern', 'Latzug', 'freq']);
    assert.equal(new Set(t.S().cards.map(c => c.id)).size, 3);
    t.w.addCard();
    assert.equal(t.S().cards.at(-1).tf, 'all');
    assert.equal(t.errors.length, 0);
  };
  const t = boot();
  t.w.importJSON(file(t, JSON.stringify({ logs: logs(), settings: { cards, defaults } })));
  await wait(60); t.confirmYes();
  check(t);
  check(boot({ storage: { fittrack_cards_v1: cards, fittrack_defaults_v1: defaults } })); // schon beschädigt gespeichert
});

test('Doppelte Eintrags-IDs: Löschen entfernt nur einen Eintrag', async () => {
  const two = ['Rudern', 'Latzug'].map(n => ({ ...log('2026-12-10', n, [W(30, 10)]), id: 'gleich' }));
  const t = boot();
  t.w.importJSON(file(t, JSON.stringify({ logs: two })));
  await wait(60); t.confirmYes();
  for (const a of [t, boot({ storage: { [K.L]: two } })]) {
    a.w.delLog('gleich'); a.confirmYes();
    assert.deepEqual(a.store(K.L).map(l => l.exercise), ['Latzug']);
  }
});

test('JSON-Import: fehlende Werte zählen als 0', async () => {
  const t = hist(boot());
  t.w.importJSON(file(t, JSON.stringify({ logs: [{ date: '2026-12-10', exercise: 'Rudern', sets: [{ done: true }] }, { date: '2026-12-10', exercise: 'Halten', sets: [{ seconds: 30 }] }] })));
  await wait(60); t.confirmYes();
  assert.deepEqual(t.plain(t.S().logs.map(l => [l.type, l.sets[0]])), [['weight', { done: true, weight: 0, reps: 0 }], ['time', { done: false, seconds: 30 }]]);
  assert.doesNotMatch(t.$('hist').textContent, /undefined/);
});

test('Verlauf zeigt zuerst 50 Trainingstage und lädt ältere nach', () => {
  const t = boot();
  t.S().logs = Array.from({ length: 60 }, (_, i) => log(t.call('addDays', '2026-12-14', -i), 'Rudern', [W(30, 10)]));
  hist(t);
  assert.equal(t.$('hist').querySelectorAll('.card').length, 50);
  const more = t.$('hist').lastElementChild;
  assert.match(more.textContent, /Ältere Trainingstage anzeigen \(10\)/);
  more.click();
  assert.equal(t.$('hist').querySelectorAll('.card').length, 60);
  assert.equal(t.$('hist').querySelectorAll('.card + button').length, 0);
});
