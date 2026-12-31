// Farben und Rundungen kommen aus den Themes in index.html (applyLook)
const v = n => `var(--${n})`;
module.exports = {
  content: ['index.html'],
  theme: { extend: {
    colors: { bg: v('bg'), card: v('card'), line: v('line'), ink: v('ink'), mut: v('mut'), ac: v('ac'), on: v('on'), soft: v('soft'), bad: v('bad'), warn: v('warn'), err: '#be123c' },
    borderRadius: { box: v('r'), r2: v('r2') },
    fontFamily: { sans: ['Barlow', 'system-ui', 'sans-serif'], num: ['"Barlow Semi Condensed"', 'Barlow', 'sans-serif'] }
  } }
};
