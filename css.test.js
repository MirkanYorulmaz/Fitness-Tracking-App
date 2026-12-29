const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');

test('tailwind.css ist aktuell (sonst: npm run css)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'css-')), out = path.join(dir, 'out.css');
  execFileSync(process.execPath, [require.resolve('tailwindcss/lib/cli.js'), '--content', 'index.html', '-i', 'tailwind.src.css', '-o', out, '--minify'], { cwd: __dirname, stdio: 'ignore' });
  const built = fs.readFileSync(out, 'utf8');
  fs.rmSync(dir, { recursive: true });
  assert.ok(built === fs.readFileSync(path.join(__dirname, 'tailwind.css'), 'utf8'), 'tailwind.css ist veraltet, bitte npm run css ausführen');
});

test('chart.umd.min.js entspricht dem Paket aus package.json (sonst: npm run chart)', () => {
  const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
  assert.ok(read('chart.umd.min.js') === read('node_modules/chart.js/dist/chart.umd.min.js'), 'chart.umd.min.js ist veraltet, bitte npm run chart ausführen');
});
