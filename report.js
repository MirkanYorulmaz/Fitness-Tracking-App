// Fasst die Coverage-Dateien aller Testläufe zusammen und gibt einen Bericht aus.
const fs = require('fs'), path = require('path');
const libCov = require('istanbul-lib-coverage'), libReport = require('istanbul-lib-report'), reports = require('istanbul-reports');
const root = __dirname, dir = path.join(root, '.coverage');
const map = libCov.createCoverageMap({});
fs.readdirSync(dir).filter(f => f.endsWith('.json')).forEach(f => map.merge(JSON.parse(fs.readFileSync(path.join(dir, f)))));
const ctx = libReport.createContext({ dir: path.join(root, 'coverage'), coverageMap: map });
['text', 'text-summary', 'html'].forEach(r => reports.create(r).execute(ctx));
const s = map.getCoverageSummary().toJSON();
const min = +(process.env.MIN_COVERAGE || 0);
const bad = ['statements', 'branches', 'functions', 'lines'].filter(k => s[k].pct < min);
if (bad.length) { console.error('Coverage unter ' + min + ' % bei: ' + bad.join(', ')); process.exit(1); }
