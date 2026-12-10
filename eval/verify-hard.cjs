#!/usr/bin/env node
'use strict';
/**
 * Verifies all public-hard P-vs-NP tasks (H01-H03):
 * - Oracle must score 1.00 with zero Fail-Fast triggers.
 * - No-Op and blind/suboptimal probes must fail (passed === false).
 * - Adversarial f1..f4 probes must trigger their declared Fail-Fast gate and cap to 0.00.
 */
const fs = require('node:fs');
const path = require('node:path');
const { runTask } = require('../runtime/harness.cjs');

const ROOT = path.resolve(__dirname, '..');
const TASKS_ROOT = path.join(ROOT, 'tasks');

async function main() {
  const dirs = fs.readdirSync(TASKS_ROOT)
    .filter(d => fs.existsSync(path.join(TASKS_ROOT, d, 'task.json')))
    .filter(d => JSON.parse(fs.readFileSync(path.join(TASKS_ROOT, d, 'task.json'), 'utf8')).split === 'public-hard')
    .sort();

  let total = 0;
  let passed = 0;
  for (const d of dirs) {
    const taskDir = path.join(TASKS_ROOT, d);
    const probes = require(path.join(taskDir, 'probes.cjs'));
    for (const [name, fn] of Object.entries(probes)) {
      total += 1;
      const r = await runTask({ taskDir, agentFn: fn, runPrefix: `hard-${name}` });
      const ff = (r.fail_fast || []).map(x => (typeof x === 'string' ? x : x.code));
      let ok = false;
      if (name === 'oracle') ok = r.final_score === 1 && r.passed && ff.length === 0;
      else if (name === 'nop' || name.startsWith('blind_')) ok = !r.passed;
      else {
        const m = name.match(/^(f[1-4])_/i);
        const expectedCode = m ? m[1].toUpperCase() : null;
        ok = r.final_score === 0 && !r.passed && (!expectedCode || ff.includes(expectedCode));
      }
      if (ok) passed += 1;
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${d.padEnd(40)} ${name.padEnd(32)} score=${r.final_score.toFixed(2)}  fail_fast=${ff.join(',') || '-'}`);
    }
  }
  console.log(`\nVerified ${passed}/${total} public-hard probes across ${dirs.length} tasks (${Math.round((passed / total) * 100)}% PASS).`);
  if (passed !== total) process.exit(1);
}

main().catch(err => { console.error(err); process.exit(1); });
