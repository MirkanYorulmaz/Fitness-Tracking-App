const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const K = { L: 'fittrack_logs_v1', W: 'fittrack_warmups_v1' };
const today = '2026-12-14';
const todays = (t, ex) => t.S().logs.filter(l => l.date === today && l.exercise === ex);

test('Checkliste: Karten, Fortschritt, letztes Training', () => {
  const t = boot();
  assert.equal(t.$('list').children.length, 8);
  assert.equal(t.$('ptext').textContent, '0 von 8 geschafft');
  assert.equal(t.$('pbar').children.length, 8);
  assert.equal(t.$('pbar').querySelectorAll('.bg-ac').length, 0);
  const first = t.$('list').children[0].textContent;
  assert.match(first, /Zuletzt 45 · 53 · 61 kg/);
  assert.match(t.$('list').children[4].textContent, /Zuletzt 10 · 12 · 14 Wdh\./); // ohne Gewicht zählen die Wdh.
  assert.match(t.$('list').children[7].textContent, /40 · 38 · 35 s/);
});

test('Übung ohne Historie zeigt Hinweis zum Starten', () => {
  const t = boot({ storage: { [K.L]: [] } });
  assert.match(t.$('list').children[0].textContent, /Noch keine Daten/);
});

test('leerer Plan zeigt Hinweis', () => {
  const t = boot();
  t.S().plans.planA.exercises = [];
  t.w.render();
  assert.match(t.$('list').textContent, /noch leer/);
  assert.equal(t.$('ptext').textContent, '0 von 0 geschafft');
  assert.equal(t.$('next').classList.contains('hidden'), true);
});

test('Satz-Fenster: Vorlage aus letztem Training, nichts abgehakt', () => {
  const t = boot();
  t.w.openLog(0);
  assert.equal(t.$('mtitle').textContent, 'Beinpresse');
  assert.match(t.$('mhint').textContent, /Am 16\.08\.: 45 · 53 · 61 kg/);
  assert.equal(t.sets().length, 3);
  assert.deepEqual(t.plain(t.S().sets.map(s => [s.weight, s.reps, s.done])), [[45, 12, false], [53, 12, false], [61, 12, false]]);
  assert.equal(t.$('gr').classList.contains('hidden'), false);
  assert.equal(t.$('logm').classList.contains('hidden'), false);
  assert.equal(t.w.openLog(99), undefined); // ungültiger Index
});

test('Satz-Fenster: Zeitübung und Übung ohne Historie', () => {
  const t = boot({ storage: { [K.L]: [] } });
  t.w.openLog(7);
  assert.equal(t.$('gr').classList.contains('hidden'), true);
  assert.match(t.$('entry').textContent, /Sekunden/);
  assert.deepEqual(t.plain(t.S().sets.map(s => s.seconds)), [45, 45, 45]);
  assert.match(t.$('mhint').textContent, /Erster Eintrag/);
  t.w.openLog(0);
  assert.deepEqual(t.plain(t.S().sets.map(s => [s.weight, s.reps])), [[15, 12], [20, 12], [25, 12]]);
});

test('Satz-Fenster: bestehender Eintrag wird bearbeitet', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-10', 'Rudern', [W(20, 10)]), log(today, 'Rudern', [W(25, 8)], { note: 'Notiz!' })] } });
  t.w.openLog(3);
  assert.equal(t.$('note').value, 'Notiz!');
  assert.match(t.$('mhint').textContent, /Am 10\.12\.: 20 kg/);
  t.w.closeLog();
  const t2 = boot({ storage: { [K.L]: [log(today, 'Rudern', [W(25, 8)])] } });
  t2.w.openLog(3);
  assert.match(t2.$('mhint').textContent, /Erster Eintrag/);
});

test('Satz abhaken legt Eintrag an, startet Pause, zweites Tippen setzt zurück', () => {
  const t = boot();
  t.w.openLog(0);
  t.w.tog(0);
  assert.equal(todays(t, 'Beinpresse').length, 1);
  assert.equal(t.S().sets[0].done, true);
  assert.equal(t.T.intervals().length, 1);
  assert.equal(t.app.tLeft, 90);
  t.w.tog(0);
  assert.equal(todays(t, 'Beinpresse').length, 0);
});

test('Abhaken an einem anderen Datum startet keine Pause', () => {
  const t = boot();
  t.$('dateIn').value = '2026-12-10'; t.ev(t.$('dateIn'), 'change');
  t.w.openLog(0); t.w.tog(1);
  assert.equal(t.T.intervals().length, 0);
  assert.equal(t.S().logs.filter(l => l.date === '2026-12-10').length, 1);
});

test('Zurück ohne abgehakten Satz speichert nichts', () => {
  const t = boot();
  t.w.openLog(0); t.w.adj(0, 'weight', 1); t.w.backLog();
  assert.equal(todays(t, 'Beinpresse').length, 0);
  assert.equal(t.$('logm').classList.contains('hidden'), true);
  assert.equal(t.$('ptext').textContent, '0 von 8 geschafft');
});

test('Satz für Satz: Pause läuft, danach kommt die nächste offene Übung', () => {
  const t = boot(), fin = t.$('fin');
  t.w.openLog(2);
  t.w.toggleNote(); t.$('note').value = '  neue Einstellung  ';
  assert.equal(fin.textContent, 'Satz 1 fertig');
  fin.click();
  assert.equal(t.T.intervals().length, 1);
  assert.equal(fin.textContent, 'Satz 2 fertig');
  assert.equal(todays(t, 'Latzug')[0].note, 'neue Einstellung');
  t.w.pick(0);
  assert.equal(fin.textContent, 'Weiter zu Satz 2');     // fertigen Satz nur ansehen
  fin.click(); assert.equal(t.S().cur, 1);
  assert.deepEqual(t.S().sets.map(s => s.done).join(), 'true,false,false');
  fin.click(); fin.click();
  assert.equal(fin.textContent, 'Weiter: Beinpresse');
  fin.click();
  assert.equal(t.$('mtitle').textContent, 'Beinpresse');
  t.w.closeLog();
  assert.equal(t.$('ptext').textContent, '1 von 8 geschafft');
  assert.equal(t.$('pbar').querySelectorAll('.bg-ac').length, 1);
  assert.match(t.$('list').children[2].textContent, /neue Einstellung/);
  assert.ok(t.$('list').children[2].querySelector('.dot.on'));
});

test('Letzte Übung beendet das Training, „Als Nächstes“ verschwindet', () => {
  const t = boot();
  t.S().plans.planA.exercises.length = 2; t.w.render();
  assert.match(t.$('next').textContent, /Beinpresse/);
  t.$('next').click(); t.w.allDone(); t.w.closeLog();
  assert.match(t.$('next').textContent, /Brustpresse/);
  t.$('next').click(); t.w.allDone();
  assert.equal(t.$('fin').textContent, 'Training fertig');
  t.$('fin').click();
  assert.equal(t.$('logm').classList.contains('hidden'), true);
  assert.equal(t.$('next').classList.contains('hidden'), true);
  assert.ok(t.toasts().some(m => /Training fertig/.test(m)));
});

test('Teilweise abgehakte Übung zählt nicht als erledigt und nennt offene Sätze', () => {
  const t = boot();
  t.w.openLog(0); t.w.tog(0); t.w.closeLog();
  assert.equal(t.$('ptext').textContent, '0 von 8 geschafft');
  assert.match(t.$('list').children[0].textContent, /1 von 3 Sätzen/);
  assert.equal(t.$('list').children[0].querySelector('.dot.on'), null);
  t.w.openLog(0); t.w.allDone(); t.w.closeLog();
  assert.equal(t.$('ptext').textContent, '1 von 8 geschafft');
  assert.doesNotMatch(t.$('list').children[0].textContent, /Sätzen/);
});

test('„Alle abhaken“ startet keine Pause', () => {
  const t = boot();
  t.w.openLog(1); t.w.allDone();
  assert.equal(t.T.intervals().length, 0);
});

test('alter Eintrag ohne abgehakte Sätze bleibt beim Ansehen erhalten', () => {
  const t = boot({ storage: { [K.L]: [log(today, 'Beinpresse', [W(61, 12, false)])] } });
  t.w.openLog(0); t.w.closeLog();
  assert.equal(todays(t, 'Beinpresse').length, 1);
});

test('Alle abhaken / Alle abwählen', () => {
  const t = boot();
  t.w.openLog(0);
  t.w.allDone();
  assert.ok(todays(t, 'Beinpresse')[0].sets.every(s => s.done));
  t.w.allNone();
  assert.equal(todays(t, 'Beinpresse').length, 0);
  assert.ok(t.S().sets.every(s => !s.done)); // Werte bleiben im Fenster
  t.w.allNone(); // ohne bestehenden Eintrag unkritisch
  assert.equal(t.S().sets.length, 3);
});

test('Häkchen zurücksetzen löscht den Tageseintrag nach Rückfrage', () => {
  const t = boot({ storage: { [K.L]: [log(today, 'Beinpresse', [W(61, 12)]), log(today, 'Latzug', [W(30, 12)])] } });
  assert.equal(t.$('ptext').textContent, '2 von 8 geschafft');
  t.$('list').children[0].querySelector('[title="Zurücksetzen"]').click();
  assert.equal(t.$('conf').classList.contains('hidden'), false);
  assert.equal(t.$('logm').classList.contains('hidden'), true); // Karte öffnet sich nicht
  t.confirmYes();
  assert.equal(todays(t, 'Beinpresse').length, 0);
  assert.equal(todays(t, 'Latzug').length, 1);
  assert.equal(t.$('ptext').textContent, '1 von 8 geschafft');
  assert.ok(t.toasts().some(m => /zurückgesetzt/.test(m)));
  t.$('conf').classList.add('hidden');
  t.w.resetDone(5); // offene Übung: nichts passiert
  assert.equal(t.$('conf').classList.contains('hidden'), true);
});

test('Gewicht, Wiederholungen und Sekunden anpassen', () => {
  const t = boot();
  t.w.openLog(0);
  t.w.adj(0, 'weight', 1); assert.equal(t.S().sets[0].weight, 53);   // Steckgewichte
  t.w.adj(0, 'weight', -1); assert.equal(t.S().sets[0].weight, 45);
  t.w.adj(0, 'reps', 1); assert.equal(t.S().sets[0].reps, 13);
  t.w.adj(0, 'reps', -1); t.w.adj(0, 'reps', -1); assert.equal(t.S().sets[0].reps, 11);
  t.w.setv(0, 'weight', '-5'); assert.equal(t.S().sets[0].weight, 0);
  t.w.setv(0, 'reps', 'abc'); assert.equal(t.S().sets[0].reps, 0);
  t.w.setv(0, 'reps', '8.5'); assert.equal(t.S().sets[0].reps, 8.5);
  t.w.closeLog();
  t.w.openLog(7);
  t.w.adj(0, 'seconds', 1); assert.equal(t.S().sets[0].seconds, 45);
  t.w.adj(0, 'seconds', -1); t.w.adj(0, 'seconds', -1); assert.equal(t.S().sets[0].seconds, 35);
  t.w.setv(0, 'seconds', '70'); assert.equal(t.S().sets[0].seconds, 70);
});

test('Änderungen an bestehendem Eintrag werden sofort gespeichert', () => {
  const t = boot();
  t.w.openLog(3); t.w.tog(0);
  t.w.adj(0, 'weight', 1); // Rudern: 20 → 25 (5er-Schritte)
  assert.equal(todays(t, 'Rudern')[0].sets[0].weight, 25);
  t.w.setv(1, 'reps', 9);
  assert.equal(todays(t, 'Rudern')[0].sets[1].reps, 9);
  t.w.allReps(15);
  assert.ok(todays(t, 'Rudern')[0].sets.every(s => s.reps === 15));
  assert.ok(t.toasts().some(m => /auf 15 gesetzt/.test(m)));
});

test('Notiz und neuer Satz bleiben beim Schließen eines bestehenden Eintrags erhalten', () => {
  const t = boot({ storage: { [K.L]: [log(today, 'Rudern', [W(25, 8)])] } });
  t.w.openLog(3);
  t.$('note').value = 'Sitz 4'; t.ev(t.$('note'), 'input');
  t.w.addSet();
  t.w.closeLog();
  assert.equal(t.store(K.L)[0].note, 'Sitz 4');
  assert.equal(t.store(K.L)[0].sets.length, 2);
});

test('Satz hinzufügen und entfernen', () => {
  const t = boot();
  t.w.openLog(0);
  t.w.addSet();
  assert.equal(t.S().sets.length, 4);
  assert.deepEqual(t.plain(t.S().sets[3]), { weight: 61, reps: 12, done: false });
  t.w.tog(3);
  t.w.delSet(3);
  assert.equal(t.S().sets.length, 3);
  assert.equal(todays(t, 'Beinpresse').length, 0); // war der einzige abgehakte Satz
  t.w.tog(0); t.w.delSet(1);
  assert.equal(todays(t, 'Beinpresse')[0].sets.length, 2);
  t.w.delSet(0); t.w.delSet(0);
  assert.equal(t.S().sets.length, 1); // letzter Satz bleibt
  t.w.delSet(0);
  assert.equal(t.S().sets.length, 1);
  t.w.closeLog();
  t.w.openLog(7); t.w.addSet();
  assert.equal(t.S().sets.at(-1).seconds, 35);
  t.S().sets = []; t.w.addSet(); // ohne Vorgänger: Standardwerte
  assert.equal(t.S().sets[0].seconds, 45);
  t.w.closeLog(); t.w.openLog(0); t.S().sets = []; t.w.addSet();
  assert.deepEqual(t.plain(t.S().sets[0]), { weight: 15, reps: 12, done: false });
});

test('Übung aus Plan entfernen', () => {
  const t = boot();
  t.w.openLog(0);
  t.w.removeFromPlan();
  assert.equal(t.$('conf').classList.contains('hidden'), false);
  t.confirmYes();
  assert.equal(t.S().plans.planA.exercises.length, 7);
  assert.equal(t.$('list').children.length, 7);
  assert.equal(t.$('logm').classList.contains('hidden'), true);
  const t2 = boot();
  t2.S().plans.planA.exercises = [t2.S().plans.planA.exercises[0]];
  t2.w.openLog(0); t2.w.removeFromPlan();
  assert.ok(t2.toasts().some(m => /Mindestens eine Übung/.test(m)));
});

test('Aufwärmen wird pro Tag gespeichert', () => {
  const t = boot();
  t.$('warm').checked = true; t.ev(t.$('warm'), 'change');
  assert.equal(t.store(K.W)[today], true);
  t.$('warm').checked = false; t.ev(t.$('warm'), 'change');
  assert.equal(t.store(K.W)[today], false);
  t.$('dateIn').value = '2026-12-10'; t.ev(t.$('dateIn'), 'change');
  assert.equal(t.$('warm').checked, false);
});

test('Datum wechseln: Kopfzeile, Liste und Rückfall auf heute', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-10', 'Rudern', [W(20, 10)])] } });
  t.$('dateIn').value = '2026-12-10'; t.ev(t.$('dateIn'), 'change');
  assert.equal(t.$('hdate').textContent, '10. Dezember');
  assert.equal(t.$('dateButtonText').textContent, 'Donnerstag');
  assert.equal(t.$('ptext').textContent, '1 von 8 geschafft');
  assert.doesNotMatch(t.$('list').children[3].textContent, /Zuletzt/); // gleicher Tag zählt nicht als "letztes Mal"
  t.$('dateIn').value = ''; t.ev(t.$('dateIn'), 'change');
  assert.equal(t.$('hdate').textContent, 'Heute');
  assert.equal(t.$('dateButtonText').textContent, 'Montag, 14. Dezember');
  assert.equal(t.S().date, today);
});

test('Nach Mitternacht springt „Heute“ auf den neuen Tag, ein gewähltes Datum bleibt', () => {
  const t = boot();
  t.setNow('2026-12-15T00:05:00');
  t.ev(t.d, 'visibilitychange');
  assert.equal(t.S().date, '2026-12-15');
  assert.equal(t.$('dateButtonText').textContent, 'Dienstag, 15. Dezember');
  t.w.selectCalendarDate('2026-12-10');
  t.setNow('2026-12-16T08:00:00');
  t.ev(t.d, 'visibilitychange');
  assert.equal(t.S().date, '2026-12-10');
});

test('Nach Mitternacht bleibt ein offener Eintrag beim alten Tag, der nächste zählt zum neuen', () => {
  const t = boot();
  t.w.openLog(0);
  t.setNow('2026-12-15T00:05:00');
  t.ev(t.d, 'visibilitychange');
  assert.equal(t.S().date, today);
  t.w.closeLog(); t.w.openLog(1);
  assert.equal(t.S().date, '2026-12-15');
});

test('Kalender zeigt Trainingsdaten, navigiert und wählt einen Tag', () => {
  const logs = [
    log('2026-12-10', 'Rudern', [W(20, 10)]),
    log('2026-12-10', 'Latzug', [W(25, 10)])
  ];
  const t = boot({ storage: { [K.L]: logs } });
  t.w.openCalendar();
  assert.equal(t.$('calendarModal').classList.contains('hidden'), false);
  assert.equal(t.$('calendarTitle').textContent, 'Dezember 2026');
  assert.match(t.$('calendarGrid').getAttribute('style'), /grid-template-columns:\s*repeat\(7,/);
  assert.match(t.$('calendarGrid').textContent, /10/);
  assert.match(t.$('calendarInfo').textContent, /Kein Training/);
  const trained = [...t.$('calendarGrid').querySelectorAll('[aria-label]')];
  assert.equal(trained.length, 1);
  assert.match(trained[0].getAttribute('aria-label'), /2 Trainingseinträge/);
  t.w.shiftCalendar(-1);
  assert.equal(t.$('calendarTitle').textContent, 'November 2026');
  t.w.shiftCalendar(1);
  t.w.selectCalendarDate('2026-12-10');
  assert.equal(t.S().date, '2026-12-10');
  assert.equal(t.$('dateIn').value, '2026-12-10');
  assert.equal(t.$('calendarModal').classList.contains('hidden'), true);
  assert.equal(t.$('hdate').textContent, '10. Dezember');
});

test('Plan-Namen mit HTML werden nicht ausgeführt', () => {
  const t = boot();
  t.S().plans.planA.exercises[0].name = '<img src=x onerror=alert(1)>';
  t.w.render();
  assert.equal(t.$('list').querySelector('img'), null);
});

test('Fehler in Inline-Handlern bleiben aus', () => { assert.equal(boot().errors.length, 0); });

test('Kalender: Wochentage, Monatslängen und Jahreswechsel stimmen', () => {
  const t = boot();
  // Leere Felder vor dem 1. (Woche beginnt am Montag) und Anzahl der Tage
  const month = () => { const c = [...t.$('calendarGrid').children].slice(7), days = c.filter(x => x.tagName === 'BUTTON'); return [c.length - days.length, days.length]; };
  t.w.openCalendar();
  assert.deepEqual([...t.$('calendarGrid').children].slice(0, 7).map(x => x.textContent), ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);
  assert.deepEqual(month(), [1, 31]);                    // 1.12.2026 ist ein Dienstag
  t.w.shiftCalendar(1);
  assert.equal(t.$('calendarTitle').textContent, 'Januar 2027');
  assert.deepEqual(month(), [4, 31]);                    // Freitag
  t.w.shiftCalendar(1);
  assert.deepEqual(month(), [0, 28]);                    // Montag
  t.w.shiftCalendar(12);
  assert.equal(t.$('calendarTitle').textContent, 'Februar 2028');
  assert.deepEqual(month(), [1, 29]);                    // Schaltjahr, Dienstag
});

test('Kalender: Antippen wählt genau diesen Tag, „Heute“ führt zurück', () => {
  const t = boot();
  const btn = txt => [...t.$('calendarModal').querySelectorAll('button')].find(b => b.textContent === txt);
  t.$('dateButton').click(); btn('3').click();
  assert.equal(t.S().date, '2026-12-03');
  assert.equal(t.$('hdate').textContent, '3. Dezember');
  assert.equal(t.$('calendarModal').classList.contains('hidden'), true);
  t.$('dateButton').click(); btn('Heute').click();
  assert.equal(t.S().date, today);
  assert.equal(t.$('hdate').textContent, 'Heute');
  assert.equal(t.$('calendarModal').classList.contains('hidden'), true);
});

test('Nachtragen: Vorlage kommt nicht aus späteren Trainings und startet keine Pause', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-01', 'Beinpresse', [W(37, 10)]), log('2026-12-12', 'Beinpresse', [W(61, 10)])] } });
  t.$('dateIn').value = '2026-12-05'; t.ev(t.$('dateIn'), 'change');
  t.w.openLog(0);
  assert.equal(t.S().sets[0].weight, 37);
  t.w.finish();
  assert.equal(t.S().logs.at(-1).date, '2026-12-05');
  assert.equal(t.T.intervals().length, 0);
});

test('Eingetippte Werte: das Feld zeigt, was gespeichert wird', () => {
  const t = boot(), shown = i => t.$('entry').querySelectorAll('.font-num')[i].textContent;
  t.w.openLog(0);
  t.w.setv(0, 'weight', '-5'); assert.equal(shown(0), '0');
  t.w.setv(0, 'weight', ''); assert.equal(shown(0), '0');
  t.w.setv(0, 'weight', '47.5'); assert.equal(shown(0), '47,5');
  t.w.setv(0, 'reps', '9'); assert.equal(shown(1), '9');
  assert.match(t.sets()[0].textContent, /47,5 × 9/);
});

test('Satz aus einem Eintrag ohne Haken entfernen: der Eintrag bleibt', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-14', 'Beinpresse', [W(50, 10, false), W(55, 10, false)])] } });
  t.w.openLog(0); t.w.delSet(0);
  assert.deepEqual(t.store(K.L)[0].sets.map(s => s.weight), [55]);
});

test('Aufwärmen nach Mitternacht zählt für den neuen Tag', () => {
  const t = boot({ now: '2026-12-14T23:59:00' });
  t.setNow('2026-12-15T00:01:00');
  t.$('warm').checked = true; t.w.toggleWarm();
  assert.deepEqual(t.store('fittrack_warmups_v1'), { '2026-12-15': true });
  assert.equal(t.$('warm').checked, true);
});

test('Wochenleiste zeigt die Woche des gewählten Tages mit Trainingstagen', () => {
  const t = boot({ storage: { [K.L]: [log('2026-12-10', 'Rudern', [W(20, 10)])] } });
  const days = () => [...t.$('week').children];
  assert.deepEqual(days().map(b => b.children[1].textContent), ['14', '15', '16', '17', '18', '19', '20']);
  t.w.selectCalendarDate('2026-12-13');                  // Sonntag gehört zur Woche davor
  assert.equal(days()[0].children[1].textContent, '7');
  assert.deepEqual(days().map(b => /trainiert/.test(b.getAttribute('aria-label'))), [false, false, false, true, false, false, false]);
  days()[3].click();
  assert.equal(t.S().date, '2026-12-10');
});
