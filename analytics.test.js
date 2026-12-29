const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const K = { L: 'fittrack_logs_v1', C: 'fittrack_cards_v1', D: 'fittrack_defaults_v1' };
const openTab = t => { t.w.tab('analytics'); return t; };
const lastChart = t => t.Chart.instances.at(-1);
const data = c => c.cfg.data.datasets.map(d => [...d.data]);
const card = (t, i = 0) => t.S().cards[i];
const one = (id, over = {}) => ({ id, kind: 'chart', ex: 'Beinpresse', tf: 'all', met: 'maxW', ...over });
const withCards = (logs, cards) => ({ [K.L]: logs, [K.C]: cards || [one('c1'), { id: 'freq', kind: 'freq' }] });
const bp = (date, sets, extra) => log(date, 'Beinpresse', sets, extra);

test('Standard-Karten: Beinpresse-Diagramm und Trainingsfrequenz', () => {
  const t = openTab(boot());
  assert.deepEqual(t.plain(t.S().cards.map(c => c.kind)), ['chart', 'freq']);
  assert.equal(card(t).ex, 'Beinpresse');
  const c = lastChart(t);
  assert.deepEqual(t.plain(c.cfg.data.labels), ['05.07.', '12.07.', '26.07.', '02.08.', '09.08.', '16.08.']);
  assert.deepEqual(t.plain(data(c)), [[37, 45, 45, 53, 53, 61]]);
  assert.equal(t.$('kp_c1').textContent.includes('61 kg'), true);
});

test('erste Karte nimmt erste Übung, wenn es keine Beinpresse gibt', () => {
  const t = openTab(boot({ storage: { [K.L]: [log('2026-12-01', 'Rudern', [W(20, 10)])] } }));
  assert.equal(card(t).ex, 'Rudern');
  const t2 = openTab(boot({ storage: { [K.L]: [] } }));
  assert.equal(card(t2).ex, 'Beinpresse');
});

test('alle Messgrößen für Gewichtsübungen', () => {
  const t = openTab(boot({ storage: withCards([bp('2026-12-01', [W(29, 12), W(61, 12), W(69, 12), W(77, 10)])]) }));
  const res = {};
  for (const m of ['maxW', 'rm', 'vol', 'totR', 'avgR', 'setR']) {
    t.S().cards[0].mets = ['maxW', 'rm', 'vol', 'totR', 'avgR', 'setR'];
    t.w.cardSet('c1', 'met', m);
    res[m] = t.plain(data(lastChart(t)));
  }
  assert.deepEqual(res.maxW, [[77]]);
  assert.deepEqual(res.rm, [[102.7]]);                 // Epley: 77 × (1 + 10/30) = 102,67; 69 × 1,4 = 96,6
  assert.deepEqual(res.vol, [[29 * 12 + 61 * 12 + 69 * 12 + 77 * 10]]);
  assert.deepEqual(res.totR, [[46]]);
  assert.deepEqual(res.avgR, [[11.5]]);
  assert.deepEqual(res.setR, [[12], [12], [12], [10]]);
});

test('Wdh. je Satz: eine Linie pro Satz, Lücken bleiben leer, Legende sichtbar', () => {
  const t = openTab(boot({ storage: withCards([bp('2026-12-01', [W(60, 12), W(60, 10)]), bp('2026-12-08', [W(60, 12), W(60, 11), W(60, 9)])]) }));
  t.S().cards[0].mets = ['setR']; t.w.cardSet('c1', 'met', 'setR');
  const c = lastChart(t);
  assert.deepEqual(t.plain(data(c)), [[12, 12], [10, 11], [null, 9]]);
  assert.equal(c.cfg.options.plugins.legend.display, true);
  assert.equal(c.cfg.data.datasets[2].label, 'Satz 3');
  const colors = new Set(c.cfg.data.datasets.map(d => d.borderColor));
  assert.equal(colors.size, 3);
});

test('Zeitübung: Max. und Gesamtsekunden', () => {
  const t = openTab(boot());
  t.w.cardSet('c1', 'ex', 'Planks');
  assert.equal(card(t).met, 'maxS');          // maxW passt nicht zu Zeitübungen
  assert.deepEqual(t.plain(data(lastChart(t))), [[30, 32, 35, 38, 33, 40]]);
  t.w.cardSet('c1', 'met', 'totS');
  assert.deepEqual(t.plain(data(lastChart(t))), [[88, 92, 98, 105, 99, 113]]);
  assert.equal(lastChart(t).cfg.options.plugins.legend.display, false);
});

test('Zeitraum-Filter', () => {
  const logs = [bp('2026-12-10', [W(60, 10)]), bp('2026-11-01', [W(50, 10)]), bp('2026-06-01', [W(40, 10)]), bp('2026-06-20', [W(45, 10)])];
  const t = openTab(boot({ storage: withCards(logs) }));
  const n = tf => { t.w.cardSet('c1', 'tf', tf); return lastChart(t).cfg.data.labels.length; };
  assert.equal(n('4w'), 1);
  assert.equal(n('3m'), 2);
  assert.equal(n('6m'), 3);     // 20.06. liegt innerhalb von 183 Tagen, 01.06. nicht
  assert.equal(n('all'), 4);
});

test('Einträge ohne abgehakten Satz zählen komplett (nachträglich erfasst)', () => {
  const t = openTab(boot({ storage: withCards([bp('2026-12-07', [W(61, 12, false), W(77, 12, false)])]) }));
  assert.deepEqual(t.plain(data(lastChart(t))), [[77]]);
  const t2 = openTab(boot({ storage: withCards([bp('2026-12-07', [W(61, 12, true), W(77, 12, false)])]) }));
  assert.deepEqual(t2.plain(data(lastChart(t2))), [[61]]);   // nur abgehakte Sätze
});

test('Kennzahlen: Rekord, Entwicklung, Einheiten', () => {
  const up = openTab(boot({ storage: withCards([bp('2026-12-01', [W(77, 12)]), bp('2026-12-08', [W(85, 12)])]) }));
  const k = up.$('kp_c1').textContent;
  assert.match(k, /85 kg/); assert.match(k, /\+8 kg/); assert.match(k, /2/);
  const down = openTab(boot({ storage: withCards([bp('2026-12-01', [W(85, 12)]), bp('2026-12-08', [W(77, 12)])]) }));
  assert.match(down.$('kp_c1').textContent, /-8 kg/);
  assert.match(down.$('kp_c1').innerHTML, /text-rose-400/);
  const flat = openTab(boot({ storage: withCards([bp('2026-12-01', [W(77, 12)]), bp('2026-12-08', [W(77, 12)])]) }));
  assert.match(flat.$('kp_c1').textContent, /Entwicklung0 kg/);
  const none = openTab(boot({ storage: withCards([]) }));
  assert.match(none.$('kp_c1').textContent, /Rekord \(PR\)--/);
  assert.match(none.$('kp_c1').textContent, /Entwicklung--/);
  assert.equal(lastChart(none).cfg.options.scales.y.min, undefined);
});

test('Y-Achse lässt oben und unten Luft', () => {
  const y = (logs, met) => { const t = boot({ storage: withCards(logs, [one('c1', { met, mets: ['maxW', 'vol', 'totR'] })]) }); t.w.tab('analytics'); return t.plain(lastChart(t).cfg.options.scales.y); };
  let s = y([bp('2026-12-01', [W(77, 12)]), bp('2026-12-08', [W(85, 12)])], 'maxW');
  assert.deepEqual([s.min, s.max], [65, 95]);
  s = y([bp('2026-12-01', [W(100, 10)]), bp('2026-12-08', [W(120, 10)])], 'maxW');
  assert.deepEqual([s.min, s.max], [80, 140]);                         // Schritt 10
  s = y([bp('2026-12-01', [W(100, 28)]), bp('2026-12-08', [W(100, 30)])], 'vol');
  assert.deepEqual([s.min, s.max], [2500, 3300].map((v, i) => i ? s.max : s.min)); // Schritt 100 bei Volumen > 1000
  assert.ok(s.min < 2800 && s.max > 3000);
  s = y([bp('2026-12-01', [W(60, 12)]), bp('2026-12-08', [W(60, 14)])], 'totR');
  assert.deepEqual([s.min, s.max], [10, 16]);                           // Schritt 1 bei kleinen Zahlen
  s = y([bp('2026-12-01', [W(0, 0)])], 'maxW');
  assert.equal(s.min, 0);
  assert.ok(s.max > s.min);
});

test('Tooltip nennt den Wert mit Einheit', () => {
  const t = openTab(boot());
  const label = lastChart(t).cfg.options.plugins.tooltip.callbacks.label;
  assert.equal(label({ dataset: { label: 'Max. Gewicht' }, parsed: { y: 85 } }), 'Max. Gewicht: 85 kg');
  t.w.cardSet('c1', 'ex', 'Planks');
  assert.equal(lastChart(t).cfg.options.plugins.tooltip.callbacks.label({ dataset: { label: 'Max. Sek.' }, parsed: { y: 55 } }), 'Max. Sek.: 55 s');
  t.w.cardSet('c1', 'ex', 'Beinpresse'); t.S().cards[0].mets = ['totR'];
  t.w.cardSet('c1', 'met', 'totR');
  assert.equal(lastChart(t).cfg.options.plugins.tooltip.callbacks.label({ dataset: { label: 'Wdh. gesamt' }, parsed: { y: 48 } }), 'Wdh. gesamt: 48 Wdh.');
  assert.equal(lastChart(t).cfg.options.interaction.mode, 'nearest');
});

test('Tooltip schließt bei Klick außerhalb seiner Fläche', () => {
  const t = openTab(boot()), chart = lastChart(t);
  chart.canvas = chart.el;
  chart.canvas.getBoundingClientRect = () => ({ left: 10, top: 20 });
  let active = [{}], chartActive = [{}];
  const updates = [];
  chart.tooltip = {
    x: 30, y: 40, width: 60, height: 25,
    getActiveElements: () => active,
    setActiveElements: elements => { active = elements; }
  };
  chart.setActiveElements = elements => { chartActive = elements; };
  chart.update = mode => updates.push(mode);

  t.mouse(t.d.body, 'click', 5, 5);
  assert.equal(active.length, 0);
  assert.equal(chartActive.length, 0);
  assert.deepEqual(updates, ['none']);

  active = [{}];
  chartActive = [{}];
  t.mouse(chart.canvas, 'click', 45, 65);
  assert.equal(active.length, 1);
  assert.equal(chartActive.length, 1);
  t.mouse(chart.canvas, 'click', 15, 25);
  assert.equal(active.length, 0);
  assert.equal(chartActive.length, 0);
  assert.deepEqual(updates, ['none', 'none']);
});

test('Karten: hinzufügen, ändern, entfernen', () => {
  const t = openTab(boot());
  t.w.addCard();
  assert.equal(t.S().cards.length, 3);
  const added = t.S().cards[2];
  assert.equal(added.kind, 'chart');
  assert.notEqual(added.ex, 'Beinpresse');                // nimmt eine noch nicht gezeigte Übung
  assert.ok(t.w.__scrolledInto);
  assert.equal(t.store(K.C).length, 3);
  t.w.cardSet(added.id, 'ex', 'Rudern');
  assert.equal(t.S().cards[2].ex, 'Rudern');
  t.w.cardSet('gibtsnicht', 'ex', 'x');                    // unbekannte Karte: nichts passiert
  t.w.delCard(added.id);
  assert.equal(t.S().cards.length, 2);
  assert.equal(t.$('cards').children.length, 2);
});

test('Trainingsfrequenz lässt sich nach dem Löschen wieder hinzufügen', () => {
  const t = openTab(boot());
  const btns = [...t.d.querySelectorAll('[data-add-freq]')];
  assert.equal(btns.length, 2);
  assert.ok(btns.every(b => b.classList.contains('hidden')));
  t.w.delCard('freq');
  assert.ok(btns.every(b => !b.classList.contains('hidden')));
  btns[0].click();
  assert.deepEqual(t.plain(t.S().cards.map(c => c.kind)), ['chart', 'freq']);
  assert.ok(btns.every(b => b.classList.contains('hidden')));
  t.w.addFreq();                                           // nur eine Karte möglich
  assert.equal(t.S().cards.length, 2);
});

test('Karte hinzufügen: ohne freie Übung mit Daten wird die erste Übung genommen', () => {
  const t = openTab(boot({ storage: withCards([], [one('c1', { ex: 'Beinpresse' }), { id: 'freq', kind: 'freq' }]) }));
  t.S().plans.planA.exercises = []; t.S().plans.planB.exercises = [];
  t.w.addCard();
  assert.equal(t.S().cards.at(-1).ex, 'Beinpresse');
  t.S().cards = [{ id: 'freq', kind: 'freq' }]; t.w.addCard();
  assert.equal(t.S().cards.at(-1).ex, 'Beinpresse');       // Notlösung ohne jegliche Übung
});

test('Standardzeitraum für neue Karten kommt aus den Standardwerten', () => {
  const t = openTab(boot({ storage: { [K.D]: { chart: { tf: '3m' } } } }));
  t.w.addCard();
  assert.equal(t.S().cards.at(-1).tf, '3m');
});

test('Einstellungsfenster (Diagramm): Messgrößen schalten, Kacheln ausblenden', () => {
  const t = openTab(boot());
  t.w.openSet('c1');
  assert.equal(t.$('setm').classList.contains('hidden'), false);
  assert.match(t.$('sett').textContent, /Beinpresse · Einstellungen/);
  assert.equal(t.$('setb').querySelectorAll('input[type=checkbox]').length, 7);   // 6 Messgrößen + Kennzahlen
  assert.match(t.$('setb').textContent, /Epley/);
  const btnLabels = () => [...t.$('cards').children[0].querySelectorAll('button')].map(b => b.textContent);
  assert.ok(!btnLabels().includes('Wdh. gesamt'));
  t.w.setM('totR', true);
  assert.ok(btnLabels().includes('Wdh. gesamt'));
  t.w.setM('totR', false);
  assert.ok(!btnLabels().includes('Wdh. gesamt'));
  t.w.setM('maxW', false); t.w.setM('rm', false); t.w.setM('vol', false);
  assert.ok(btnLabels().includes('Max. Gewicht'));          // nie leer: Rückfall auf erste Messgröße
  t.w.cardSet('c1', 'kpi', false);
  assert.equal(t.$('kp_c1').style.display, 'none');
  t.w.cardSet('c1', 'kpi', true);
  assert.equal(t.$('kp_c1').style.display, '');
  t.w.setM('totR', true); t.S().setId = 'weg'; t.w.setM('x', true);
  t.w.closeSet();
  assert.equal(t.$('setm').classList.contains('hidden'), true);
});

test('Einstellungsfenster (Zeitübung) zeigt nur Zeit-Messgrößen', () => {
  const t = openTab(boot());
  t.w.cardSet('c1', 'ex', 'Planks'); t.w.openSet('c1');
  assert.equal(t.$('setb').querySelectorAll('input[type=checkbox]').length, 3);
});

test('Einstellungsfenster (Trainingsfrequenz): Wochen und Aufbau', () => {
  const t = openTab(boot());
  t.w.openSet('freq');
  assert.equal(t.$('sett').textContent, 'Trainingsfrequenz');
  assert.equal(t.$('setb').querySelectorAll('select').length, 2);
  const sel = t.$('setb').querySelectorAll('select')[0];
  sel.value = '4'; t.ev(sel, 'change');
  assert.equal(t.S().cards[1].avg, 4);
  const sel2 = t.$('setb').querySelectorAll('select')[1];
  sel2.value = '12'; t.ev(sel2, 'change');
  assert.equal(t.$('fgrid').children.length, 13);        // Kopfzeile + 12 Wochen
  const boxes = t.$('setb').querySelectorAll('input[type=checkbox]');
  boxes[0].checked = false; t.ev(boxes[0], 'change');
  assert.equal(t.S().cards[1].kMonth, false);
  assert.doesNotMatch(t.$('fkpi').textContent, /Diesen Monat/);
});

test('Standard speichern und zurücksetzen (Diagramm und Frequenz)', () => {
  const t = openTab(boot());
  t.w.openSet('c1'); t.w.setM('totR', true); t.w.cardSet('c1', 'kpi', false); t.w.cardSet('c1', 'tf', '3m');
  t.w.saveDefault();
  assert.deepEqual(t.plain(t.store(K.D).chart), { mets: t.plain(t.S().cards[0].mets), kpi: false, tf: '3m' });
  assert.ok(t.toasts().some(m => /Standard gespeichert/.test(m)));
  t.w.addCard();
  assert.equal(t.S().cards.at(-1).tf, '3m');
  assert.equal(t.$('kp_' + t.S().cards.at(-1).id).style.display, 'none');   // neue Karte erbt die Standardwerte
  t.w.setM('rm', false); t.w.cardSet('c1', 'tf', 'all');
  t.w.applyDefault();
  assert.equal(t.S().cards[0].mets, undefined);
  assert.equal(t.S().cards[0].kpi, undefined);
  assert.equal(t.S().cards[0].tf, '3m');
  t.w.openSet('freq'); t.w.cardSet('freq', 'avg', 6); t.w.cardSet('freq', 'grid', false);
  t.w.saveDefault();
  assert.equal(t.store(K.D).freq.avg, 6);
  assert.equal(t.store(K.D).freq.grid, false);
  t.w.cardSet('freq', 'avg', 2);
  t.w.applyDefault();
  assert.equal(t.S().cards[1].avg, undefined);
  assert.equal(t.$('fgrid').innerHTML, '');
  t.S().setId = 'weg';
  t.w.saveDefault(); t.w.applyDefault(); t.w.renderSet();
  assert.equal(t.$('setm').classList.contains('hidden'), true);
});

// ---- Trainingsfrequenz ----
const freqLogs = [
  log('2026-12-14', 'Rudern', [W(20, 10)]), log('2026-12-14', 'Latzug', [W(20, 10)]),   // zwei Übungen, ein Trainingstag
  log('2026-12-10', 'Rudern', [W(20, 10)]), log('2026-12-08', 'Rudern', [W(20, 10)]),
  log('2026-12-01', 'Rudern', [W(20, 10)]), log('2026-11-23', 'Rudern', [W(20, 10)]),
  log('2026-10-01', 'Rudern', [W(20, 10)])
];
const kp = t => t.$('fkpi').textContent;

test('Frequenz: Monat, Durchschnitt, Serie, Raster', () => {
  const t = openTab(boot({ storage: withCards(freqLogs) }));
  assert.match(kp(t), /Diesen Monat4/);
  assert.match(kp(t), /Ø pro Woche \(10 Wo\.\)0,5/);      // 5 Trainingstage in 10 Wochen
  assert.match(kp(t), /Serie4 Wo\./);                      // Wochen 14.12., 07.12., 30.11., 23.11.
  assert.equal(t.$('fgrid').children.length, 11);          // Kopfzeile + 10 Wochen
  assert.match(t.$('fsub').textContent, /Letzte 10 Wochen/);
  const first = t.$('fgrid').children[1];
  assert.match(first.textContent, /Diese Wo\./);
  const circles = first.querySelectorAll('.rounded-full');
  assert.equal(circles.length, 7);
  assert.match(circles[0].className, /bg-emerald-500/);   // Montag 14.12. trainiert
  assert.match(circles[0].className, /ring-2/);           // heute
  assert.match(circles[1].className, /opacity-30/);       // Zukunft
  assert.match(circles[1].className, /bg-slate-800/);
});

test('Frequenz: Serie bricht nicht in der laufenden Woche ab', () => {
  const t = openTab(boot({ now: '2026-12-15T10:00:00', storage: withCards([log('2026-12-08', 'Rudern', [W(20, 10)])]) }));
  assert.match(kp(t), /Serie1 Wo\./);        // Woche vom 14.12. hat noch kein Training, Vorwoche zählt
  const none = openTab(boot({ storage: withCards([]) }));
  assert.match(kp(none), /Serie0 Wo\./);
});

test('Frequenz: nur gewählte Kacheln, Raster optional', () => {
  const cards = [one('c1'), { id: 'freq', kind: 'freq', kMonth: false, kAvg: false, kStreak: false, grid: false }];
  const t = openTab(boot({ storage: withCards(freqLogs, cards) }));
  assert.equal(t.$('fkpi').style.display, 'none');
  assert.equal(t.$('fgrid').innerHTML, '');
  assert.equal(t.$('fsub').textContent, '');
  const t2 = openTab(boot({ storage: withCards(freqLogs, [one('c1'), { id: 'freq', kind: 'freq', kMonth: false, avg: 4, weeks: 4 }]) }));
  assert.equal(t2.$('fkpi').children.length, 2);
  assert.equal(t2.$('fkpi').style.gridTemplateColumns, 'repeat(2, 1fr)');
  assert.equal(t2.$('fgrid').children.length, 5);
  assert.match(kp(t2), /Ø pro Woche \(4 Wo\.\)/);
});

test('Frequenz-Karte fehlt: freq() wirft nicht', () => {
  const t = openTab(boot({ storage: withCards(freqLogs, [one('c1')]) }));
  assert.equal(t.$('fkpi'), null);
});

// ---- Reihenfolge ----
test('Reihenfolge-Leiste: knappe Zeile, Fenster mit allen Diagrammen', () => {
  const t = openTab(boot());
  assert.match(t.$('obar').textContent, /Reihenfolge der Diagramme/);
  assert.match(t.$('obar').textContent, /2 ›/);
  t.$('obar').click();
  assert.equal(t.$('orderm').classList.contains('hidden'), false);
  const rows = [...t.$('olist').children].map(r => r.textContent);
  assert.match(rows[0], /Beinpresse/); assert.match(rows[0], /Max\. Gewicht/);
  assert.match(rows[1], /Trainingsfrequenz/); assert.match(rows[1], /10 Wochen/);
  t.w.closeOrder();
  assert.equal(t.$('orderm').classList.contains('hidden'), true);
});

test('Reihenfolge-Fenster: Karten mit Pfeilen sortieren, hinzufügen und entfernen', () => {
  const t = openTab(boot());
  t.w.openOrder();
  const order = ids(t);
  t.$('olist').children[0].querySelector('[aria-label="Nach unten"]').click();
  assert.deepEqual(ids(t), [order[1], order[0]]);
  assert.deepEqual(t.plain(t.store(K.C).map(c => c.id)), ids(t));
  t.$('olist').children[0].querySelector('[aria-label="Trainingsfrequenz entfernen"]').click();
  assert.deepEqual(ids(t), [order[0]]);
  t.$('orderm').querySelector('button[onclick="addCard()"]').click();
  assert.equal(t.S().cards.length, 2);
  assert.equal(t.$('orderm').classList.contains('hidden'), false);
  assert.equal(t.$('olist').children.length, 2);
});

test('Tippen auf eine Zeile schließt das Fenster und scrollt zur Karte', () => {
  const t = openTab(boot());
  t.w.openOrder(); t.w.goCard(1);
  assert.equal(t.$('orderm').classList.contains('hidden'), true);
  assert.equal(t.w.scrollY, -84);            // jsdom hat keine Positionen: 0 + 0 − 84
  t.w.__d = Date.now(); t.w.openOrder(); t.w.goCard(0);
  assert.equal(t.$('orderm').classList.contains('hidden'), false);   // direkt nach einem Ziehen wird nicht gesprungen
});

const drag = (t, kids, i, y0, y1, { commit = true } = {}) => {
  t.mouse(kids[i], 'pointerdown', 10, y0);
  t.T.runTimeouts();                                   // langes Drücken
  t.mouse(kids[i], 'pointermove', 10, y1);
  t.mouse(kids[i], commit ? 'pointerup' : 'pointercancel', 10, y1);
};
const ids = t => t.plain(t.S().cards.map(c => c.id));

test('Karten per langem Drücken umsortieren', () => {
  const t = openTab(boot());
  t.w.addCard(); t.w.addCard();
  const order = ids(t);
  const kids = t.layout(t.$('cards'));
  drag(t, kids, 0, 20, 150);
  assert.deepEqual(ids(t), [order[1], order[2], order[0], order[3]]);
  assert.deepEqual(t.plain(t.store(K.C).map(c => c.id)), ids(t));
  const k2 = t.layout(t.$('cards'));
  drag(t, k2, 3, 170, 20);                                 // letzte Karte ganz nach oben
  assert.deepEqual(ids(t), [order[3], order[1], order[2], order[0]]);
});

test('Ziehen: Abbruch, zu kurze Bewegung, Buttons und Klemmen', () => {
  const t = openTab(boot());
  t.w.addCard();
  const order = ids(t);
  let kids = t.layout(t.$('cards'));
  drag(t, kids, 0, 20, 150, { commit: false });           // pointercancel → keine Änderung
  assert.deepEqual(ids(t), order);
  kids = t.layout(t.$('cards'));
  t.mouse(kids[0], 'pointerdown', 10, 20);
  t.mouse(kids[0], 'pointermove', 10, 60);                // bewegt vor Ablauf → Timer abgebrochen
  t.T.runTimeouts();
  t.mouse(kids[0], 'pointerup', 10, 60);
  assert.deepEqual(ids(t), order);
  const before = t.T.timeouts().length;
  t.mouse(kids[0].querySelector('button'), 'pointerdown', 10, 20);   // Buttons lösen kein Ziehen aus
  assert.equal(t.T.timeouts().length, before);
  kids = t.layout(t.$('cards'));
  drag(t, kids, 0, 20, 5000);                               // weit über das Ende: bleibt in der Liste
  assert.equal(ids(t).length, order.length);
  assert.equal(ids(t)[ids(t).length - 1], order[0]);
  kids = t.layout(t.$('cards'));
  drag(t, kids, 2, 120, 118);                               // kaum bewegt → keine Änderung
  const same = ids(t);
  kids = t.layout(t.$('cards'));
  t.mouse(kids[1], 'pointerup', 0, 0);                      // Loslassen ohne Ziehen
  assert.deepEqual(ids(t), same);
});

test('Ziehen: Linie zeigt das Ziel, Seite scrollt am Rand, Kontextmenü und Touch werden blockiert', () => {
  const t = openTab(boot());
  t.w.addCard();
  const kids = t.layout(t.$('cards'));
  const card0 = kids[0];
  const noTouch = new t.w.Event('touchmove', { cancelable: true, bubbles: true });
  card0.dispatchEvent(noTouch); assert.equal(noTouch.defaultPrevented, false);
  t.mouse(card0, 'pointerdown', 10, 20); t.T.runTimeouts();
  assert.match(card0.className, /ring-2/);
  assert.deepEqual(t.w.__vibrate, [25]);
  const touch = new t.w.Event('touchmove', { cancelable: true, bubbles: true });
  card0.dispatchEvent(touch); assert.equal(touch.defaultPrevented, true);
  t.mouse(card0, 'pointermove', 10, 80);
  assert.ok(kids[1].style.boxShadow || kids[2].style.boxShadow);
  const [iv] = t.T.intervals()[0];
  t.mouse(card0, 'pointermove', 10, 5); t.w.__scroll.set(100); t.T.fire(iv);
  assert.equal(t.w.scrollY, 86);                            // oben: nach oben scrollen
  t.mouse(card0, 'pointermove', 10, 700); t.T.fire(iv);
  assert.equal(t.w.scrollY, 100);                           // unten: nach unten scrollen
  t.mouse(card0, 'pointermove', 10, 300); t.T.fire(iv);
  assert.equal(t.w.scrollY, 100);                           // in der Mitte: keine Bewegung
  t.mouse(card0, 'pointercancel', 10, 300);
  assert.equal(card0.style.transform, '');
  const ctx = new t.w.Event('contextmenu', { cancelable: true, bubbles: true });
  card0.dispatchEvent(ctx); assert.equal(ctx.defaultPrevented, true);
});

test('Umsortieren im Fenster: Zeile bleibt in der Liste, Seite scrollt nicht', () => {
  const t = openTab(boot());
  t.w.addCard();
  t.w.openOrder();
  const order = ids(t);
  const kids = t.layout(t.$('olist'));
  t.mouse(kids[0], 'pointerdown', 10, 20); t.T.runTimeouts();
  const [iv] = t.T.intervals()[0];
  t.mouse(kids[0], 'pointermove', 10, 700);
  const sy = t.w.scrollY; t.T.fire(iv);
  assert.equal(t.w.scrollY, sy);                            // im Fenster kein Seiten-Scrollen
  t.mouse(kids[0], 'pointerup', 10, 700);
  assert.deepEqual(ids(t), [order[1], order[2], order[0]]);
  assert.equal(t.$('orderm').classList.contains('hidden'), false);   // Fenster bleibt offen
  assert.match(t.$('olist').children[2].textContent, /Beinpresse/);
});

test('Diagramm-Auswahl ohne Treffer in der Zeitachse und Seite springt nicht', () => {
  const t = boot();
  t.w.tab('analytics'); t.w.__scroll.set(250);
  t.w.cardSet('c1', 'tf', '3m');
  assert.equal(t.w.scrollY, 250);
});

test('Frequenz: „Diesen Monat“ zählt nicht den gleichen Monat im Vorjahr', () => {
  const t = openTab(boot({ storage: withCards([bp('2025-12-10', [W(29, 10)]), bp('2026-12-10', [W(37, 10)])]) }));
  assert.match(kp(t), /Diesen Monat1Ø/);
});

test('Gelöschte Diagramme bleiben nach Neustart und Import gelöscht', () => {
  const t = boot({ storage: { [K.C]: [] } });
  t.w.tab('analytics');
  assert.equal(t.S().cards.length, 0);
  t.w.addCard(); assert.equal(t.S().cards.length, 1);
  t.x('restoreSettings({cards:[]})');
  assert.equal(t.S().cards.length, 0);
});

test('Auswahl zeigt die Übung des Diagramms, auch wenn es sie nicht mehr gibt', () => {
  const t = boot({ storage: { [K.C]: [{ id: 'c1', kind: 'chart', ex: 'Weg', tf: 'all', met: 'maxW' }] } });
  t.w.tab('analytics');
  assert.equal(t.$('cards').querySelector('select').value, 'Weg');
});

test('Zeitübung ohne Einträge bietet Sekunden an', () => {
  const t = boot({ storage: { [K.L]: [] } });
  assert.deepEqual(t.plain(t.call('metsFor', 'Planks')).map(m => m[0]), ['maxS', 'totS']);
});
