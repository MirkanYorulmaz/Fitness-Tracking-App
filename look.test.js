// Aussehen: Themes, Eingabearten, Ziffernblock, Schieberad
const test = require('node:test'), assert = require('node:assert/strict');
const { boot, log, W } = require('./harness');
const O = 'fittrack_look_v1', L = 'fittrack_logs_v1';
const css = (t, k) => t.d.documentElement.style.getPropertyValue('--' + k);
const press = (t, keys) => [...keys].forEach(k => t.w.key(k));

test('Theme wählen, Neustart, ungültige Werte', () => {
  const t = boot();
  assert.equal(css(t, 'bg'), '#0b1120');
  t.$('profBtn').click();
  assert.equal(t.$('themes').children.length, 6);
  [...t.$('themes').children].find(b => /Tag/.test(b.textContent)).click();
  assert.equal(css(t, 'bg'), '#f1f1ee');
  assert.equal(t.$('themes').querySelectorAll('[aria-pressed=true]').length, 1);
  assert.deepEqual(t.store(O), { theme: 'tag', auto: false, input: 'tasten' });
  assert.equal(css(boot({ storage: { [O]: t.store(O) } }), 'bg'), '#f1f1ee');
  for (const v of ['junk', '7', { theme: 'constructor', auto: 1, input: 'x' }])
    assert.deepEqual(boot({ storage: { [O]: v } }).plain(boot({ storage: { [O]: v } }).S().look), { theme: 'nacht', auto: false, input: 'tasten' });
});

test('Schrift ist in jedem Theme gut lesbar (Kontrast mindestens 4,5)', () => {
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
  const themes = boot().x('TH');
  for (const [k, c] of Object.entries(themes))
    for (const [a, b] of [['ink', 'bg'], ['ink', 'card'], ['ink', 'soft'], ['mut', 'bg'], ['mut', 'card'], ['on', 'ac'], ['ac', 'bg'], ['ac', 'card'], ['ac', 'soft'], ['bad', 'soft'], ['bad', 'card'], ['warn', 'card']]) {
      const [x, y] = [lum(c[a]), lum(c[b])], r = (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
      assert.ok(r >= 4.5, k + ': ' + a + ' auf ' + b + ' ' + r.toFixed(2));
    }
});

test('Statusleiste der Android-App passt zum Theme', () => {
  const t = boot(), styles = [];
  t.w.Capacitor = { isNativePlatform: () => true, Plugins: { SystemBars: { setStyle: async o => { styles.push(o.style); } } } };
  t.w.setLook({ theme: 'salbei' }); t.w.setLook({ theme: 'beere' });
  assert.deepEqual(styles, ['LIGHT', 'DARK']);
});

test('Aussehen steckt im Backup, ältere Backups ändern es nicht', async () => {
  const t = boot({ storage: { [O]: { theme: 'beere', auto: false, input: 'rad' } } });
  await t.w.exportJSON();
  const f = boot(), load = d => { f.w.FileReader = class { readAsText(x) { this.onload({ target: { result: x } }); } }; f.w.importJSON({ target: { files: [d] } }); f.confirmYes(); };
  load(t.w.__blobs[0].parts[0]);
  assert.deepEqual(f.store(O), { theme: 'beere', auto: false, input: 'rad' });
  assert.equal(css(f, 'bg'), '#2b0d22');
  load(JSON.stringify({ logs: [] }));
  assert.equal(f.S().look.theme, 'beere');
});

test('Pausenlänge auf der Seite „Aussehen“', () => {
  const t = boot();
  t.w.tab('look'); t.$('pauses').children[2].click();
  assert.equal(t.app.tSec, 120);
  assert.equal(t.$('pauses').children[2].getAttribute('aria-pressed'), 'true');
});

test('Ziffernblock: tippen, Komma, löschen, Grenzen', () => {
  const t = boot(), w = () => t.S().sets[0].weight;
  t.w.setLook({ input: 'block' }); t.w.openLog(0);
  press(t, '47,25'); assert.equal(w(), 47.25);
  press(t, '9'); assert.equal(w(), 47.25);               // höchstens zwei Stellen nach dem Komma
  press(t, '<<<'); assert.equal(w(), 47);
  press(t, '<<'); assert.equal(w(), 0);
  press(t, ',5'); assert.equal(w(), 0.5);
  t.w.focusF(1);
  press(t, '8,'); assert.equal(t.S().sets[0].reps, 8);   // Wiederholungen ohne Komma
  press(t, '<0'); press(t, '9'); assert.equal(t.S().sets[0].reps, 9);
  t.w.pick(1); press(t, '<'); assert.equal(t.S().sets[1].weight, 5); // 53 → 5
  t.w.finish(); assert.equal(t.store(L).at(-1).sets[1].weight, 5);
  t.w.closeLog(); t.w.openLog(7); press(t, '75'); assert.equal(t.S().sets[0].seconds, 75);
});

test('Ziffernblock schlägt die Stufen rund um das letzte Gewicht vor', () => {
  const t = boot(), quick = () => [...t.$('entry').children[1].children];
  t.w.openLog(0); t.w.openPad(0);
  assert.deepEqual(quick().map(b => b.textContent), ['37', '45', '53', '61']);
  quick()[2].click(); assert.equal(t.S().sets[0].weight, 53);
  t.w.focusF(1); assert.deepEqual(quick().map(b => b.textContent), ['8', '10', '12', '15']);
  t.w.finish(); assert.equal(t.S().pad, false);          // danach wieder große Tasten
  t.w.closeLog(); t.w.openLog(7); t.w.openPad(0);
  assert.deepEqual(quick().map(b => b.textContent), ['30', '45', '60', '90']);
  const lb = boot({ storage: { fittrack_profile_v1: { name: '', weight: 0, unit: 'lb' }, [L]: [] } });
  lb.w.openLog(1); lb.w.openPad(0);
  const q = [...lb.$('entry').children[1].children]; assert.deepEqual(q.map(b => b.textContent), ['25', '30', '35', '40']);
  q[3].click(); assert.match(lb.sets()[0].textContent, /40 × 12/);
});

test('Schieberad: Stufen, freies Gewicht, eigene Liste, sofort gespeichert', () => {
  const t = boot(), el = f => t.$('wh_' + f), roll = (f, i) => { el(f).scrollLeft = i * 92; t.w.onWheel(f); };
  t.w.setLook({ input: 'rad' });
  t.w.openLog(0); t.w.finish(); t.w.pick(0);
  assert.equal(el('weight').children.length, 31);        // 5 bis 245 kg in 8er-Schritten
  roll('weight', 6); assert.equal(t.store(L).at(-1).sets[0].weight, 53);
  roll('reps', 8); assert.equal(t.store(L).at(-1).sets[0].reps, 8);
  assert.match(t.sets()[0].textContent, /53 × 8/);
  t.w.setv(0, 'weight', '47.25');
  assert.equal(el('weight').querySelector('.on').textContent, '47,25');
  el('weight').scrollTo = o => { t.w.__to = o.left; };
  el('weight').children[2].click(); assert.equal(t.w.__to, 184);
  t.w.closeLog();
  t.w.openEdit('Brustpresse'); t.$('addMode').value = 'list'; t.$('addList').value = '5 10 20'; t.w.addModeChg(); t.w.addEx();
  t.w.openLog(1);
  assert.deepEqual([...el('weight').children].map(b => b.textContent), ['5', '10', '20']);
  t.w.closeLog(); t.w.openLog(7); assert.equal(el('seconds').querySelector('.on').textContent, '40');
  roll('seconds', 0); assert.equal(t.S().sets[0].seconds, 0);
});

test('Neue Stufen gelten sofort im offenen Satz-Fenster', () => {
  const t = boot();
  t.w.openLog(0); t.w.openEdit('Beinpresse'); t.$('addStep').value = '10'; t.w.addEx();
  assert.match(t.$('entry').textContent, /10-kg-Schritte/);
});

test('Großer Wert im Fortschritt: Unterschied zum Training davor', () => {
  const big = logs => { const t = boot({ storage: { [L]: logs } }); t.w.tab('analytics'); return t.$('bg_c1').textContent; };
  const bp = (d, w) => log(d, 'Beinpresse', [W(w, 10)]);
  assert.match(big([bp('2026-12-01', 40), bp('2026-12-08', 42.5)]), /^42,5 kg\+2,5 kg seit dem 01\.12\./);
  assert.match(big([bp('2026-12-01', 40), bp('2026-12-08', 37)]), /−3 kg/);
  assert.match(big([bp('2026-12-01', 40), bp('2026-12-08', 40)]), /Gleich geblieben/);
  assert.match(big([bp('2026-12-01', 40)]), /Erstes Training am 01\.12\./);
  assert.match(big([]), /Noch keine Daten/);
});
