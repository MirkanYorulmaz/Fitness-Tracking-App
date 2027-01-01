const test = require('node:test'), assert = require('node:assert/strict');
const { boot } = require('./harness');
const K = { T: 'fittrack_timer_preset_v1' };

test('Hinweise erscheinen und verschwinden wieder', () => {
  const t = boot();
  t.w.toast('Hallo');
  t.w.toast('Fehler!', true);
  const [ok, err] = [...t.$('toasts').children];
  assert.match(ok.className, /bg-ink/);
  assert.match(err.className, /bg-err/);
  assert.deepEqual(t.toasts(), ['Hallo', 'Fehler!']);
  t.T.runTimeouts();
  assert.equal(t.$('toasts').children.length, 0);
});

test('Rückfrage-Fenster: Bestätigen und Abbrechen', () => {
  const t = boot();
  let n = 0;
  t.w.confirmBox('Titel', 'Text', () => n++);
  assert.equal(t.$('ct').textContent, 'Titel');
  assert.equal(t.$('cm').textContent, 'Text');
  assert.equal(t.$('conf').classList.contains('hidden'), false);
  t.$('conf').querySelectorAll('button')[0].click();
  assert.equal(t.$('conf').classList.contains('hidden'), true);
  assert.equal(n, 0);
  t.w.confirmBox('Titel', 'Text', () => n++); t.confirmYes();
  assert.equal(n, 1);
  assert.equal(t.$('conf').classList.contains('hidden'), true);
});

test('Pause-Timer: Voreinstellung, Start, Pause, Ende mit Hinweis', () => {
  const t = boot();
  assert.equal(t.$('ttext').textContent, '01:30');
  t.w.preset(60);
  assert.equal(t.$('ttext').textContent, '01:00');
  assert.equal(t.store(K.T), 60);
  assert.equal(t.app.tSec, 60);
  t.w.toggleTimer();
  assert.equal(t.T.intervals().length, 1);
  const [iv] = t.T.intervals()[0];
  t.advance(1); t.T.fire(iv); t.advance(1); t.T.fire(iv);
  assert.equal(t.$('ttext').textContent, '00:58');
  t.w.toggleTimer();                                     // Pause
  assert.equal(t.T.intervals().length, 0);
  t.w.toggleTimer();                                     // weiter bei 58
  assert.equal(t.app.tLeft, 58);
  t.advance(58);
  const [iv2] = t.T.intervals()[0];
  t.T.fire(iv2);
  assert.equal(t.$('ttext').textContent, '00:00');
  assert.equal(t.$('banner').classList.contains('hidden'), false);
  assert.deepEqual(t.plain(t.w.__vibrate), [[200, 100, 200]]);
  assert.equal(t.T.intervals().length, 0);
  t.$('banner').querySelector('button').click();         // OK blendet das Banner aus
  assert.equal(t.$('banner').classList.contains('hidden'), true);
  t.w.toggleTimer();                                     // bei 0 startet er neu
  assert.equal(t.app.tLeft, 60);
  t.w.resetTimer();
  assert.equal(t.T.intervals().length, 0);
  assert.equal(t.$('ttext').textContent, '01:00');
});

test('Pause-Timer verliert keine Zeit, wenn die App pausiert war', () => {
  const t = boot();
  t.w.startT(90);
  t.advance(70);                                         // keine Ticks im Hintergrund
  t.ev(t.d, 'visibilitychange');
  assert.equal(t.$('ttext').textContent, '00:20');
  t.advance(60);
  t.ev(t.d, 'visibilitychange');
  assert.equal(t.$('ttext').textContent, '00:00');
  assert.equal(t.$('banner').classList.contains('hidden'), false);
  assert.equal(t.T.intervals().length, 0);
});

test('Pausenende wird in der Android-App als Benachrichtigung geplant', async () => {
  const t = boot(), log = [], flush = () => new Promise(r => setTimeout(r, 5));
  let display = 'prompt', exact = 'denied';
  t.w.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: {
    checkPermissions: async () => ({ display }),
    requestPermissions: async () => { log.push('frage'); display = 'granted'; return { display }; },
    checkExactNotificationSetting: async () => ({ exact_alarm: exact }),
    schedule: async o => { log.push(o.notifications[0]); },
    cancel: async () => { log.push('aus'); }
  } } };
  t.w.startT(90); await flush();
  assert.equal(log[0], 'frage');
  assert.equal(log[1].schedule.at.getTime(), new Date('2026-12-14T10:01:30').getTime());
  assert.equal(log[1].isExactNotification, true);         // einmalige Nachfrage durch Android
  t.w.toggleTimer(); await flush();
  assert.equal(log.at(-1), 'aus');
  t.w.startT(60); await flush();
  assert.equal(log.at(-1).isExactNotification, false);    // abgelehnt: nicht erneut fragen
  t.w.startT(60); t.w.resetTimer(); await flush();
  assert.equal(log.at(-1), 'aus');                        // sofort abgebrochen: nichts geplant
  display = 'denied'; const n = log.length;
  t.w.startT(60); await flush();
  assert.equal(log.length, n);
});

test('Timer-Ende ohne Vibration auf dem Gerät', () => {
  const t = boot({ vibrate: false });
  t.app.tLeft = 1; t.w.startT(); t.advance(1);
  t.T.fire(t.T.intervals()[0][0]);
  assert.equal(t.$('banner').classList.contains('hidden'), false);
  t.w.startT(30);
  assert.equal(t.$('banner').classList.contains('hidden'), true);
  assert.equal(t.app.tLeft, 30);
});

test('Pausenleiste: nur während der Pause sichtbar, andere Länge und Stopp', () => {
  const t = boot(), on = () => t.d.body.classList.contains('rest');
  const btn = x => [...t.$('rest').querySelectorAll('button')].find(b => b.textContent === x);
  assert.equal(on(), false);
  t.w.startT(90);
  assert.equal(on(), true);
  btn('2 min').click();                                  // läuft mit der neuen Länge weiter
  assert.equal(t.$('ttext').textContent, '02:00');
  assert.equal(t.T.intervals().length, 1);
  assert.equal(t.store(K.T), 120);
  t.w.toggleTimer();
  assert.equal(t.$('rlabel').textContent, 'Angehalten');
  t.w.toggleTimer(); t.advance(30); t.T.fire(t.T.intervals()[0][0]);
  assert.equal(t.$('rfill').style.width, '75%');
  t.w.toggleTimer();
  assert.equal(on(), true);                              // angehalten bleibt sie stehen
  btn('Stopp').click();
  assert.equal(on(), false);
  t.w.startT(1); t.advance(1); t.T.fire(t.T.intervals()[0][0]);
  assert.equal(on(), false);
});

test('Tabs: nur der gewählte ist sichtbar, Navigation hebt ihn hervor', () => {
  const t = boot();
  const vis = () => ['training', 'analytics', 'history'].filter(n => !t.$('tab-' + n).classList.contains('hidden'));
  assert.deepEqual(vis(), ['training']);
  t.$('nav-analytics').click();
  assert.deepEqual(vis(), ['analytics']);
  assert.equal(t.$('nav-analytics').getAttribute('aria-current'), 'page');
  assert.equal(t.$('nav-training').getAttribute('aria-current'), null);
  t.$('nav-history').click();
  assert.deepEqual(vis(), ['history']);
  t.$('nav-training').click();
  assert.deepEqual(vis(), ['training']);
  assert.equal(t.app.curTab, 'training');
});

test('Tabs merken sich ihre Scrollposition', () => {
  const t = boot();
  t.w.__scroll.set(300);
  t.w.tab('history');
  assert.equal(t.w.scrollY, 0);
  t.w.__scroll.set(120);
  t.w.tab('analytics');
  assert.equal(t.w.scrollY, 0);
  t.w.__scroll.set(777);
  t.w.tab('training');
  assert.equal(t.w.scrollY, 300);
  t.w.tab('history');
  assert.equal(t.w.scrollY, 120);
  t.w.tab('analytics');
  assert.equal(t.w.scrollY, 777);
});

test('Das Neuzeichnen der Fortschrittsseite lässt die Scrollposition stehen', () => {
  const t = boot();
  t.w.tab('analytics'); t.w.__scroll.set(420);
  t.w.analytics();
  assert.equal(t.w.scrollY, 420);
});

test('Start ohne Fehler und ohne ungefangene Ausnahmen in Handlern', () => {
  const t = boot();
  ['nav-analytics', 'nav-history', 'nav-training'].forEach(id => t.$(id).click());
  t.d.querySelectorAll('#rest button, #week button, #planbar button').forEach(b => b.click());
  t.w.openManage(); t.w.closeManage(); t.w.openOrder(); t.w.closeOrder();
  assert.deepEqual(t.errors, []);
});

test('Abbruch, während Android die Benachrichtigung noch plant: sie wird wieder entfernt', async () => {
  const t = boot(), flush = () => new Promise(r => setTimeout(r, 5));
  let planned = false, finish;
  t.w.Capacitor = { isNativePlatform: () => true, Plugins: { LocalNotifications: {
    checkPermissions: async () => ({ display: 'granted' }),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    schedule: () => new Promise(r => { finish = () => { planned = true; r(); }; }),
    cancel: async () => { planned = false; }
  } } };
  t.w.startT(60); await flush();
  t.w.resetTimer(); finish(); await flush();
  assert.equal(planned, false);
});

test('Zurück-Taste schließt das oberste Fenster, sonst geht die App in den Hintergrund', () => {
  const t = boot(); let back, min = 0;
  t.w.Capacitor = { isNativePlatform: () => true, Plugins: { App: { addListener: (n, f) => { assert.equal(n, 'backButton'); back = f; }, minimizeApp: () => { min++; } } } };
  t.w.bindBack();
  const open = () => [...t.d.querySelectorAll('body > div.fixed.inset-0')].filter(e => !e.classList.contains('hidden')).map(e => e.id);
  t.w.openLog(0); t.w.openEdit('Beinpresse');
  assert.deepEqual(open(), ['logm', 'addm']);
  back(); assert.deepEqual(open(), ['logm']);
  back(); assert.deepEqual(open(), []);
  assert.equal(min, 0);
  for (const code of ['clearAll()', 'openManage()', 'openProf()', 'openCalendar()', "tab('analytics');openOrder()", 'openSet(S.cards[0].id)']) {
    t.x(code); assert.equal(open().length, 1, code);
    back(); assert.deepEqual(open(), [], code);
  }
  t.w.tab('look'); back(); assert.equal(t.app.curTab, 'training');
  t.w.openLog(0); t.w.openPad(0); back(); assert.deepEqual(open(), ['logm']); assert.equal(t.S().pad, false); // erst der Ziffernblock
  back(); assert.equal(min, 0);
  back(); assert.equal(min, 1);
});

test('Pausenleiste bleibt beim Anhalten und bei neuer Länge stehen, Neustart beginnt von vorn', () => {
  const t = boot(), on = () => t.d.body.classList.contains('rest');
  const btn = x => [...t.$('rest').querySelectorAll('button')].find(b => b.textContent === x);
  t.w.startT(90);
  btn('Anhalten').click();                               // sofort: Restzeit ist noch die volle Länge
  assert.equal(on(), true);
  assert.equal(t.$('rlabel').textContent, 'Angehalten');
  t.$('rtime').click();
  assert.equal(t.$('rlen').classList.contains('hidden'), false);
  btn('60 s').click();                                   // angehalten: neue Länge, läuft noch nicht
  assert.equal(on(), true);
  assert.equal(t.$('ttext').textContent, '01:00');
  assert.equal(t.T.intervals().length, 0);
  assert.equal(t.$('rlen').classList.contains('hidden'), true);
  btn('Weiter').click(); t.advance(20); t.T.fire(t.T.intervals()[0][0]);
  assert.equal(t.$('ttext').textContent, '00:40');
  btn('Neustart').click();
  assert.equal(t.$('ttext').textContent, '01:00');
  assert.equal(t.T.intervals().length, 1);
  t.$('rtime').click(); btn('Stopp').click();
  assert.equal(on(), false);
  assert.equal(t.$('rlen').classList.contains('hidden'), true);
});

test('Auswahlfenster: öffnet statt der Systemliste, übernimmt die Wahl, schließt', () => {
  const t = boot(), open = () => !t.$('pickm').classList.contains('hidden'), opts = () => [...t.$('pickList').querySelectorAll('button')];
  t.w.openCat();
  assert.equal(t.ev(t.$('catG'), 'mousedown'), false);   // Systemliste unterdrückt
  t.$('catG').click();
  assert.equal(open(), true);
  assert.equal(t.$('pickTitle').textContent, 'Muskelgruppe');
  assert.equal(opts()[0].getAttribute('aria-pressed'), 'true');
  const all = t.$('catCount').textContent;
  opts().find(b => b.textContent === 'Brust').click();
  assert.equal(open(), false);
  assert.equal(t.$('catG').value, 'Brust');
  assert.notEqual(t.$('catCount').textContent, all);
  t.$('catG').click(); opts().find(b => b.textContent === 'Brust').click(); // gleiche Wahl schließt nur
  assert.equal(open(), false);
  t.$('catG').click(); t.$('pickList').click(); assert.equal(open(), true);
  t.$('pickm').click(); assert.equal(open(), false);     // neben das Fenster getippt
  const key = (el, k) => el.dispatchEvent(new t.w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  key(t.$('catE'), 'Tab'); assert.equal(open(), false);
  key(t.$('catE'), 'Enter'); assert.equal(open(), true);
  key(t.d.body, 'Escape'); assert.equal(open(), false);
  t.$('catE').click(); t.w.closeTop();                   // Zurück-Taste schließt nur die Auswahl
  assert.equal(open(), false);
  assert.equal(t.$('catm').classList.contains('hidden'), false);
  t.w.closeCat(); t.w.openProf(); t.$('profUnit').click();
  assert.equal(t.$('pickTitle').textContent, 'Einheit');
  t.w.closePick(); t.w.tab('analytics');
  const ex = t.$('cards').querySelector('select'); ex.click(); // nach Muskelgruppen gegliedert
  assert.ok([...t.$('pickList').querySelectorAll('p')].some(p => p.textContent === 'Rücken'));
  opts().find(b => b.textContent === 'Latzug').click();
  assert.equal(t.S().cards[0].ex, 'Latzug');
  t.w.openSet('freq'); t.$('setb').querySelector('select').click();
  assert.equal(t.$('pickTitle').textContent, 'Durchschnitt über …');
});

test('Einstellungen lassen sich über einen Knopf verlassen', () => {
  const t = boot(), x = id => t.$(id).querySelector('[aria-label="Schließen"]');
  t.w.tab('look'); t.$('lookHead').querySelector('button').click();
  assert.equal(t.app.curTab, 'training');
  for (const [open, id] of [['openManage', 'manm'], ['openProf', 'profm'], ['openAdd', 'addm']]) {
    t.w[open](); assert.equal(t.$(id).classList.contains('hidden'), false);
    x(id).click(); assert.equal(t.$(id).classList.contains('hidden'), true, id);
  }
});
