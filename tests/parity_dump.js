// Dumps specs for many seeds with the browser/JS generator. Compared against Python by test_parity.py
const CC = require('../assets/core.js');
const out = [];
for (let seed = 1; seed <= 150; seed++) {
  for (const ct of CC.CHART_TYPES) for (const d of CC.DIFFICULTIES) out.push(CC.makeSpec(seed * 7919 % 100000, ct, d));
}
process.stdout.write(JSON.stringify(out));
