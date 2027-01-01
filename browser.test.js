// Prüft die App in einem echten Chrome im Handyformat: Darstellung, Diagramme, Dateien, Berührung.
// jsdom (alle anderen Tests) berechnet kein Layout und nutzt eine Chart.js-Attrappe.
// Anderer Browser: CHROME_PATH=/pfad/zu/chrome
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const { boot, log, W } = require('./harness');
const URL_ = 'http://localhost/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const NOW = new Date('2026-12-14T10:00:00Z');
const fixtures = () => { const t = boot(); return t.plain(t.S().logs).map(({ exId, ...l }) => l); };

let browser, missing;
test.before(async () => {
  try { browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }); }
  catch (e) { if (process.env.CI || process.env.CHROME_PATH) throw e; missing = 'Chrome nicht gefunden'; }
});
test.after(() => browser && browser.close());

// Startet die App und schlägt am Ende bei jedem Fehler in der Konsole fehl (auch bei Verstößen gegen die CSP)
const inApp = (name, fn, o = {}) => test(name, async t => {
  if (missing) return t.skip(missing);
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  try {
    const page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await ctx.route('**/*', r => {
      const u = new URL(r.request().url()), f = path.join(__dirname, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
      if (u.pathname === '/favicon.ico') return r.fulfill({ status: 204 });
      return u.origin + '/' === URL_ && fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] }) : r.abort();
    });
    await page.clock.setFixedTime(NOW);
    await page.addInitScript(logs => { if (!localStorage.length) localStorage.setItem('fittrack_logs_v1', JSON.stringify(logs)); }, o.logs || fixtures());
    await page.goto(URL_);
    await fn(page);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});
// Elemente, die seitlich aus dem Bildschirm ragen (absichtlich scrollbare Leisten ausgenommen)
const overflow = page => page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => {
  const r = e.getBoundingClientRect();
  return r.width && r.height && !e.closest('#planbar, #sets, .wheel, #next svg') && (r.left < -1 || r.right > innerWidth + 1);
}).map(e => e.tagName + '#' + e.id + ' ' + e.textContent.trim().slice(0, 30)));

inApp('Browser: Kalender steht in sieben Spalten unter dem richtigen Wochentag', async page => {
  await page.locator('#dateButton').tap();
  const cells = await page.locator('#calendarGrid > *').evaluateAll(a => a.map(e => { const r = e.getBoundingClientRect(); return { t: e.firstChild ? e.firstChild.textContent : '', x: r.left + r.width / 2, y: r.top }; }));
  const at = t => cells.find(c => c.t === t);
  assert.equal(new Set(cells.slice(0, 7).map(c => Math.round(c.x))).size, 7);
  for (const [head, days] of [['Di', ['1', '8', '29']], ['Mo', ['7', '14', '28']], ['So', ['6', '27']]])
    for (const d of days) assert.ok(Math.abs(at(d).x - at(head).x) < 1, d + '. steht nicht unter ' + head);
  assert.ok(at('7').y > at('6').y);
  await page.locator('#calendarGrid button', { hasText: /^3$/ }).tap();
  assert.equal(await page.locator('#hdate').textContent(), '3. Dezember');
});

inApp('Browser: Seiten und Fenster passen auf ein schmales Handy', async page => {
  const views = [["tab('training')"], ["tab('analytics')"], ["tab('history')"], ["tab('look')"],
    ["tab('training');openLog(0)", '#logm'], ["openLog(7)", '#logm'], ["openLog(0);openPad(0)", '#logm'], ["S.look.input='rad';openLog(0)", '#logm'], ["S.look.input='tasten';openLog(0);setv(0,'weight','1102.25')", '#logm'], ["openCalendar()", '#calendarModal'], ["openAdd()", '#addm'], ["openCat()", '#catm'], ["openInfo(CAT.find(c=>c.id==='One-Arm_Kettlebell_Split_Jerk'),'',true)", '#infom'], ["openEdit('Beinpresse')", '#addm'],
    ["openProf()", '#profm'], ["openManage()", '#manm'], ["tab('analytics');openOrder()", '#orderm'], ["openSet(S.cards[0].id)", '#setm'], ["clearAll()", '#conf']];
  for (const [code, modal] of views) {
    await page.evaluate(code);
    assert.deepEqual(await overflow(page), [], code);
    if (!modal) continue;
    const box = await page.locator(modal + ' > div').boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 741, code + ' ragt über den Bildschirm');
    await page.locator(modal).evaluate(e => e.classList.add('hidden'));
  }
});

inApp('Browser: letzte Einträge jeder Seite sind nicht von der unteren Leiste verdeckt', async page => {
  for (const [tab, last] of [['training', '#tab-training .dash'], ['analytics', '#tab-analytics > p'], ['history', '#backup']]) {
    await page.locator('#nav-' + tab).tap();
    // zwei Bilder warten: die App stellt beim Wechsel selbst noch die Scrollposition her
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { scrollTo(0, document.documentElement.scrollHeight); r(); }))));
    const a = await page.locator(last).boundingBox(), nav = await page.locator('nav').boundingBox();
    assert.ok(a.y + a.height <= nav.y, tab);
  }
});

inApp('Browser: Training per Berührung erfassen, übersteht das Neuladen', async page => {
  const key = k => page.locator('#entry').getByRole('button', { name: k, exact: true }).tap();
  await page.locator('#next').tap();
  await page.getByLabel('kg eintippen').tap();
  for (const k of ['4', '7', 'Komma', '5']) await key(k);
  await page.locator('#entry button', { hasText: 'Wiederholungen' }).tap(); await key('9');
  await page.locator('#fin').tap();
  assert.deepEqual(await page.evaluate(() => S.logs.at(-1).sets[0]), { weight: 47.5, reps: 9, done: true });
  await page.getByLabel('kg erhöhen').tap();             // Satz 2: 53 → 61
  assert.match(await page.locator('#sets').textContent(), /61 × 12/);
  await page.locator('#logm').getByLabel('Zurück').tap();
  await page.reload();
  assert.match(await page.locator('#list > div').first().textContent(), /1 von 3 Sätzen/);
});

inApp('Browser: Schieberad rastet ein und erreicht den ersten und letzten Wert', async page => {
  await page.evaluate("setLook({input:'rad'});openLog(0)");
  const w = page.locator('#wh_weight'), at = () => page.evaluate(() => S.sets[0].weight);
  const centered = () => w.evaluate(e => { const r = e.getBoundingClientRect(), b = e.querySelector('.on').getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - r.left - r.width / 2) < 1; });
  assert.ok(await centered()); assert.equal(await at(), 45);
  await w.evaluate(e => { e.scrollLeft += 110; });
  await page.waitForFunction(() => S.sets[0].weight === 53);
  await w.evaluate(e => { e.scrollLeft = 1e6; }); await page.waitForFunction(() => S.sets[0].weight === 245);
  assert.ok(await centered());
  await w.evaluate(e => { e.scrollLeft = 0; }); await page.waitForFunction(() => S.sets[0].weight === 5);
  assert.ok(await centered());
  assert.match(await page.locator('#sets').textContent(), /^Satz 15 × 12/);
});

inApp('Browser: Theme färbt die Seite um, Schrift ist geladen', async page => {
  const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  assert.equal(await bg(), 'rgb(11, 17, 32)');
  await page.locator('#profBtn').tap(); await page.getByText('Salbei').tap();
  assert.equal(await bg(), 'rgb(219, 230, 209)');
  await page.reload();
  assert.equal(await bg(), 'rgb(219, 230, 209)');
  assert.ok(await page.evaluate(async () => (await document.fonts.load('700 16px Barlow')).length && (await document.fonts.load('700 16px "Barlow Semi Condensed"')).length));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate('setLook({auto:true})');
  assert.equal(await bg(), 'rgb(241, 241, 238)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => getComputedStyle(document.documentElement).backgroundColor === 'rgb(11, 17, 32)');
});

inApp('Browser: Diagramm wird mit Chart.js wirklich gezeichnet', async page => {
  await page.locator('#nav-analytics').tap();
  const r = await page.evaluate(async () => {
    const ch = Object.values(CH)[0]; ch.update('none'); ch.draw(); // sofort zeichnen, nicht erst im nächsten Bild
    const c = ch.canvas, px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let line = 0; for (let i = 0; i < px.length; i += 4) if (px[i] === 52 && px[i + 1] === 211 && px[i + 2] === 153 && px[i + 3] === 255) line++;
    const m = ch.getDatasetMeta(0).data.map(p => p.y);
    return { line, points: m.length, rising: m.at(-1) < m[0], w: c.clientWidth };
  });
  assert.ok(r.line > 200, 'keine Linie gezeichnet');
  assert.equal(r.points, 6);
  assert.ok(r.rising && r.w > 200);
});

inApp('Browser: JSON-Export lässt sich nach „Alles löschen“ wieder einlesen', async page => {
  await page.locator('#nav-history').tap();
  const logs = () => page.evaluate(() => JSON.parse(localStorage.getItem('fittrack_logs_v1'))), before = await logs();
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByText('Backup speichern').tap()]);
  assert.equal(d.suggestedFilename(), 'workout-backup-2026-12-14.json');
  const buffer = fs.readFileSync(await d.path());
  await page.getByText('Alles löschen').tap(); await page.locator('#cy').tap();
  assert.deepEqual(await logs(), []);
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer });
  await page.locator('#cy').tap();
  await page.getByText('Einträge importiert').waitFor();
  assert.deepEqual(await logs(), before);
});

inApp('Browser: lange Namen und Notizen sprengen das Layout nicht', async page => {
  for (const t of ['training', 'history', 'analytics']) {
    await page.evaluate("tab('" + t + "')");
    assert.deepEqual(await overflow(page), [], t);
  }
}, { logs: [log('2026-12-14', 'Beinpresse', Array.from({ length: 8 }, () => W(102.5, 12)), { note: 'Donaudampfschifffahrtsgesellschaft'.repeat(4) }),
  log('2026-12-14', 'Schulterdrückenanderkabelzugmaschine'.repeat(3), [W(20, 10)])] });

inApp('Browser: „Übungen“ direkt nach dem Eintippen eines Plannamens wechselt den Plan', async page => {
  await page.evaluate('openManage()');
  await page.locator('#planl input:not([type=checkbox])').first().fill(' Push ');
  await page.locator('#planl button', { hasText: 'Übungen' }).nth(1).tap();
  assert.deepEqual(await page.evaluate(() => [S.me, S.plans.planA.name]), ['planB', 'Push']);
  assert.equal(await page.locator('#planl input:not([type=checkbox])').first().inputValue(), 'Push');
});

inApp('Browser: Übung im Katalog suchen, Anleitung lesen und hinzufügen', async page => {
  await page.getByRole('button', { name: 'Übung hinzufügen' }).tap();
  await page.getByLabel('Übung suchen').fill('liegestütze');
  await page.getByText('Liegestütz', { exact: true }).tap();
  assert.ok(await page.getByRole('link', { name: 'Videos auf Deutsch' }).isVisible());
  const b = await page.locator('#infoAdd').boundingBox(); assert.ok(b.y + b.height <= 740);
  await page.locator('#infoAdd').tap();
  await page.locator('#catm').getByLabel('Schließen').tap();
  assert.match(await page.locator('#list > div').last().textContent(), /Liegestütz/);
});

inApp('Browser: Zeichnung bewegt sich, bei „weniger Bewegung“ erst nach Tippen; ausführliche Anleitung passt', async page => {
  const art = () => page.locator('#infoFig svg').first().innerHTML(), open = () => page.evaluate("openInfo(CAT.find(c=>c.id==='Barbell_Squat'))");
  const moves = async () => { const a = await art(); for (let i = 1; i < 12; i++) { await page.clock.setFixedTime(new Date(+NOW + i * 1000)); await page.waitForTimeout(60); } return a !== await art(); };
  await open(); assert.ok(await moves());
  await page.evaluate('closeInfo()');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(); assert.equal(await moves(), false);
  await page.getByLabel('Bewegung abspielen').tap(); assert.ok(await moves());
  await page.locator('#infoMore').tap();
  assert.ok(await page.getByText('Häufige Fehler').isVisible());
  assert.deepEqual(await overflow(page), []);
});

inApp('Browser: eigenes Auswahlfenster statt der Systemliste', async page => {
  await page.evaluate('openCat()');
  await page.locator('#catE').tap();
  assert.equal(await page.locator('#catE').evaluate(e => CSS.supports('selector(:open)') && e.matches(':open')), false);
  await page.locator('#pickm > div').evaluate(e => Promise.all(e.getAnimations().map(a => a.finished)));
  const box = await page.locator('#pickm > div').boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 741);
  assert.deepEqual(await overflow(page), []);
  await page.locator('#pickList button', { hasText: 'Langhantel' }).tap();
  assert.equal(await page.locator('#pickm').isVisible(), false);
  assert.equal(await page.locator('#catE').inputValue(), 'Langhantel');
});

inApp('Browser: Pausenleiste auf dem Hauptbildschirm, Zurück-Knopf bleibt beim Scrollen sichtbar', async page => {
  await page.evaluate('startT(90)');
  await page.locator('#rest button', { hasText: 'Anhalten' }).tap();
  await page.locator('#rtime').tap();
  assert.deepEqual(await overflow(page), []);
  const rest = await page.locator('#rest').boundingBox(), nav = await page.locator('nav').boundingBox();
  assert.ok(rest.y + rest.height <= nav.y + 1);
  await page.locator('#rest button', { hasText: 'Stopp' }).tap();
  assert.equal(await page.locator('#rest').isVisible(), false);
  await page.evaluate("tab('look')");
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { scrollTo(0, 9999); requestAnimationFrame(r); }))));
  assert.ok(await page.evaluate('scrollY') > 50);
  await page.locator('#lookHead button').tap({ force: true });
  assert.equal(await page.evaluate('curTab'), 'training');
});
