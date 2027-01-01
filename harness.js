// Test-Harness: lädt die App (index.html) in jsdom, instrumentiert das Skript mit Istanbul
// und stellt Uhr, Timer, Scrollen, Chart.js und Datei-Downloads als kontrollierbare Attrappen bereit.
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { createInstrumenter } = require('istanbul-lib-instrument');
const libCov = require('istanbul-lib-coverage');

const root = __dirname;
const HTML = process.env.FITTRACK_HTML || path.join(root, 'index.html');
const raw = fs.readFileSync(HTML, 'utf8');
const SCRIPT = raw.split('<script>').pop().split('</script>')[0];
const KATALOG = ['katalog.js', 'figuren.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
const page = new JSDOM(raw);
page.window.document.querySelectorAll('script, link').forEach(el => el.remove());
const MARKUP = page.serialize();
page.window.close();
fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
const APPFILE = path.join(root, '.cache', 'app.js');
fs.writeFileSync(APPFILE, SCRIPT);
const inst = createInstrumenter({ coverageVariable: '__coverage__', esModules: false, produceSourceMap: false });
const INSTRUMENTED = inst.instrumentSync(SCRIPT, APPFILE);
// Zugriff auf interne let/const-Variablen der App für die Tests
const TAIL = `;window.__t={get S(){return S},get tLeft(){return tLeft},set tLeft(v){tLeft=v},get tSec(){return tSec},get tInt(){return tInt},get curTab(){return curTab},CH,K,KC,KD,DEF,MET,HINT,TF,WM,TM,DEFC,DEFF,DEFSTEP,DEMO};`;

// Feste, frei erfundene Testdaten (unabhängig von den Beispieldaten der App).
// Wird automatisch geladen, wenn ein Test keine eigenen Einträge vorgibt (oder boot({ demo: true }) die App-Beispieldaten will).
const FX = [
  ['07-05', 'Beinpresse', '21x10 29x10 37x10'], ['07-12', 'Beinpresse', '29x10 37x10 45x10'], ['07-26', 'Beinpresse', '29x12 37x12 45x12'],
  ['08-02', 'Beinpresse', '37x12 45x12 53x12'], ['08-09', 'Beinpresse', '37x12 45x12 53x12'], ['08-16', 'Beinpresse', '45x12 53x12 61x12'],
  ['07-05', 'Brustpresse', '10x12 15x12 20x10'], ['07-12', 'Brustpresse', '15x12 20x10 25x12'], ['07-26', 'Brustpresse', '20x12 25x12 30x10'],
  ['07-05', 'Latzug', '20x12 25x12 30x10'], ['07-12', 'Latzug', '25x12 30x12 35x8'],
  ['07-05', 'Rudern', '15x12 20x12 20x12'], ['07-12', 'Rudern', '15x12 20x12 25x10'], ['08-09', 'Rudern', '20x12 25x12 30x11', 'neue Einstellung'],
  ['07-05', 'Hyperextensions', '0x10 0x10 0x10'], ['07-12', 'Hyperextensions', '0x10 0x12 0x14'],
  ['07-05', 'Schulter seitlich heben', '5x12 10x12 10x10'], ['07-12', 'Schulter seitlich heben', '10x12 10x12 15x10'],
  ['07-05', 'Planks', '30 30 28'], ['07-12', 'Planks', '32 30 30'], ['07-26', 'Planks', '35 33 30'],
  ['08-02', 'Planks', '38 35 32'], ['08-09', 'Planks', '33 33 33'], ['08-16', 'Planks', '40 38 35'],
  ['07-05', 'Facepulls', '10x12 15x12 15x10']
];
const fixtureLogs = () => FX.map((r, i) => {
  const time = r[1] === 'Planks';
  return { id: 'fx_' + i, date: '2026-' + r[0], exercise: r[1], type: time ? 'time' : 'weight', note: r[3] || '',
    sets: r[2].split(' ').map(x => { if (time) return { seconds: +x, done: true }; const p = x.split('x'); return { weight: +p[0], reps: +p[1], done: true }; }) };
});

const covMap = libCov.createCoverageMap({});
const wins = [];
process.on('exit', () => {
  wins.forEach(w => { try { if (w.__coverage__) covMap.merge(w.__coverage__); } catch (_) {} });
  fs.mkdirSync(path.join(root, '.coverage'), { recursive: true });
  fs.writeFileSync(path.join(root, '.coverage', process.pid + '.json'), JSON.stringify(covMap.toJSON()));
});

function boot(o = {}) {
  const errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push((e.detail && e.detail.message) || e.message));
  const dom = new JSDOM(MARKUP, { url: 'https://t.test/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window; wins.push(w);
  const NOW = new Date(o.now || '2026-12-14T10:00:00');
  const RD = w.Date;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(NOW.getTime()); } static now() { return NOW.getTime(); } };
  let sy = 0;
  Object.defineProperty(w, 'scrollY', { get: () => sy, configurable: true });
  w.scrollTo = (x, y) => { sy = (x && typeof x === 'object') ? x.top : y; };
  w.scrollBy = (x, y) => { sy += y; };
  w.Element.prototype.scrollIntoView = function () { w.__scrolledInto = this; };
  w.requestAnimationFrame = f => { f(); return 1; };
  w.__scroll = { set: v => { sy = v; } };
  // Timer
  const timers = new Map(); let tid = 0;
  w.setTimeout = (f, ms) => { timers.set(++tid, { f, ms, interval: false }); return tid; };
  w.setInterval = (f, ms) => { timers.set(++tid, { f, ms, interval: true }); return tid; };
  w.clearTimeout = w.clearInterval = i => { timers.delete(i); };
  const T = {
    all: () => [...timers.entries()],
    intervals: () => [...timers.entries()].filter(([, t]) => t.interval),
    timeouts: () => [...timers.entries()].filter(([, t]) => !t.interval),
    fire: id => { const t = timers.get(id); if (!t) return; if (!t.interval) timers.delete(id); t.f(); },
    runTimeouts: () => { for (let n = 0; n < 20; n++) { const ts = T.timeouts(); if (!ts.length) break; ts.forEach(([id]) => T.fire(id)); } },
    clear: () => timers.clear()
  };
  // Chart.js
  class FakeChart { constructor(el, cfg) { this.el = el; this.cfg = cfg; FakeChart.instances.push(this); } destroy() { this.destroyed = true; } }
  FakeChart.instances = []; w.Chart = FakeChart;
  // Downloads
  w.__clicks = []; w.__blobs = [];
  w.Blob = class { constructor(p, op) { this.parts = p; this.type = (op || {}).type; w.__blobs.push(this); } };
  w.URL.createObjectURL = b => 'blob:x'; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () { w.__clicks.push({ href: this.href, download: this.download }); };
  w.__vibrate = [];
  if (o.vibrate !== false) Object.defineProperty(w.navigator, 'vibrate', { value: p => { w.__vibrate.push(p); return true; }, configurable: true });
  // Speicher vorbelegen (ohne eigene Einträge: feste Testdaten, außer demo: true)
  const st = { ...(o.storage || {}) };
  if (!o.demo && !('fittrack_logs_v1' in st)) st.fittrack_logs_v1 = fixtureLogs();
  Object.entries(st).forEach(([k, v]) => w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
  const d = w.document, $ = id => d.getElementById(id);
  // wie im Browser als normales Skript ausführen: let/const liegen dann im globalen Gültigkeitsbereich (auch für onclick-Attribute)
  const kat = d.createElement('script'); kat.textContent = KATALOG; d.body.appendChild(kat);
  const sc = d.createElement('script'); sc.textContent = INSTRUMENTED + TAIL; d.body.appendChild(sc);
  if (errors.length) throw new Error('Fehler beim Start: ' + errors[0]);
  const ev = (el, type, init) => el.dispatchEvent(new w.Event(type, { bubbles: true, cancelable: true, ...(init || {}) }));
  const mouse = (el, type, x, y) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }));
  return {
    w, d, $, T, setNow: v => NOW.setTime(new RD(v).getTime()), Chart: FakeChart, app: w.__t, ev, mouse, errors,
    x: code => w.eval(code),
    plain: v => JSON.parse(JSON.stringify(v)),
    call: (fn, ...a) => w.eval(fn + '(' + a.map(v => JSON.stringify(v)).join(',') + ')'),
    S: () => w.__t.S,
    store: k => { const v = w.localStorage.getItem(k); return v === null ? null : JSON.parse(v); },
    toasts: () => [...$('toasts').children].map(e => e.textContent),
    advance: s => NOW.setTime(NOW.getTime() + s * 1000),
    confirmYes: () => $('cy').click(),
    sets: () => [...$('sets').children],
    // eine Zeile mit festen Rechtecken ausstatten, damit Drag-Berechnungen in jsdom sinnvoll sind
    layout: (box, h = 40, gap = 10) => {
      const kids = [...box.children];
      kids.forEach((k, i) => { k.getBoundingClientRect = () => ({ top: i * (h + gap), height: h, bottom: i * (h + gap) + h }); });
      box.getBoundingClientRect = () => ({ top: 0, height: kids.length * (h + gap), bottom: kids.length * (h + gap) });
      return kids;
    }
  };
}
const log = (date, exercise, sets, extra = {}) => ({ id: 'id_' + date + '_' + exercise, date, exercise, type: extra.type || 'weight', note: extra.note || '', sets });
const W = (weight, reps, done = true) => ({ weight, reps, done });
module.exports = { boot, log, W, HTML };
