'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pairedBootstrapCI, pairedSignFlipPValue, holmBonferroni } = require('../eval/stats.cjs');

test('Paired bootstrap CI, exact sign-flip p-value, and Holm-Bonferroni correction are deterministic and accurate', () => {
  const a = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const b = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const ci = pairedBootstrapCI(a, b, { B: 5000, seed: 2027 });
  assert.equal(ci.mean_diff, 1);
  assert.equal(ci.ci_lo, 1);
  assert.equal(ci.ci_hi, 1);

  const pExact = pairedSignFlipPValue(a, b);
  // 2 / 2^14 = 0.000122 -> rounds to 0.0001
  assert.equal(pExact, 0.0001);

  const adj = holmBonferroni([0.001, 0.02, 0.04, 0.25]);
  assert.deepEqual(adj, [0.004, 0.06, 0.08, 0.25]);
});
