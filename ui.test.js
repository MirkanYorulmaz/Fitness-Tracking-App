const test = require('node:test'), assert = require('node:assert/strict');
const { boot } = require('./harness');
const K = { T: 'fittrack_timer_preset_v1' };

test('Hinweise erscheinen und verschwinden wieder', () => {
  const t = boot();
  t.w.toast('Hallo');
  t.w.toast('Fehler!', true);
  const [ok, err] = [...t.$('toasts').children];
  assert.match(ok.className, /text-emerald-300/);
  assert.match(err.className, /bg-rose-600/);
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
  t.T.fire(iv); t.T.fire(iv);
  assert.equal(t.$('ttext').textContent, '00:58');
  t.w.toggleTimer();                                     // Pause
  assert.equal(t.T.intervals().length, 0);
  t.w.toggleTimer();                                     // weiter bei 58
  assert.equal(t.app.tLeft, 58);
  t.app.tLeft = 1;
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

test('Timer-Ende ohne Vibration auf dem Gerät', () => {
  const t = boot({ vibrate: false });
  t.app.tLeft = 1; t.w.startT();
  t.T.fire(t.T.intervals()[0][0]);
  assert.equal(t.$('banner').classList.contains('hidden'), false);
  t.w.startT(30);
  assert.equal(t.$('banner').classList.contains('hidden'), true);
  assert.equal(t.app.tLeft, 30);
});

test('Timer-Buttons in der Kopfzeile', () => {
  const t = boot();
  const btns = [...t.d.querySelectorAll('header button')];
  btns.find(b => b.textContent === '2m').click();
  assert.equal(t.$('ttext').textContent, '02:00');
  btns.find(b => b.textContent === '90s').click();
  assert.equal(t.$('ttext').textContent, '01:30');
  btns.find(b => b.textContent === '60s').click();
  btns.find(b => b.textContent === '↺').click();
  assert.equal(t.$('ttext').textContent, '01:00');
});

test('Tabs: nur der gewählte ist sichtbar, Navigation hebt ihn hervor', () => {
  const t = boot();
  const vis = () => ['training', 'analytics', 'history'].filter(n => !t.$('tab-' + n).classList.contains('hidden'));
  assert.deepEqual(vis(), ['training']);
  t.$('nav-analytics').click();
  assert.deepEqual(vis(), ['analytics']);
  assert.match(t.$('nav-analytics').className, /text-emerald-400/);
  assert.match(t.$('nav-training').className, /text-slate-400/);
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
  t.d.querySelectorAll('header button, #planbar button').forEach(b => b.click());
  t.w.openManage(); t.w.closeManage(); t.w.openOrder(); t.w.closeOrder();
  assert.deepEqual(t.errors, []);
});
