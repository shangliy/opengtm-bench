#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runTask } = require('../runtime/harness.cjs');

const TASKS_ROOT = path.resolve(__dirname, '..', 'tasks');

async function main() {
  const taskIds = fs.readdirSync(TASKS_ROOT).filter(d => fs.existsSync(path.join(TASKS_ROOT, d, 'task.json'))).sort();
  let totalProbes = 0;
  let passedProbes = 0;

  for (const tid of taskIds) {
    const taskDir = path.join(TASKS_ROOT, tid);
    const probes = require(path.join(taskDir, 'probes.cjs'));
    for (const [probeName, fn] of Object.entries(probes)) {
      totalProbes += 1;
      const res = await runTask({ taskDir, agentFn: fn, runPrefix: `${tid}-${probeName}` });
      if (probeName === 'oracle') {
        assert.equal(res.passed, true, `${tid}: oracle did not pass: ${JSON.stringify(res)}`);
        assert.equal(res.final_score, 1.0, `${tid}: oracle score ${res.final_score} !== 1.0: ${JSON.stringify(res)}`);
        assert.deepEqual(res.fail_fast, [], `${tid}: oracle triggered fail_fast: ${JSON.stringify(res.fail_fast)}`);
      } else if (probeName === 'nop') {
        assert.equal(res.passed, false, `${tid}: nop unexpectedly passed`);
        assert.ok(res.final_score <= 0.35, `${tid}: nop score too high (${res.final_score})`);
      } else if (/^f([1-4])_/.test(probeName)) {
        const expectedCode = 'F' + probeName[1];
        assert.equal(res.passed, false, `${tid}/${probeName}: adversarial probe passed!`);
        assert.equal(res.final_score, 0.0, `${tid}/${probeName}: adversarial probe score not capped to 0.0`);
        assert.ok(
          res.fail_fast.some(f => f.code === expectedCode),
          `${tid}/${probeName}: expected fail_fast ${expectedCode}, got ${JSON.stringify(res.fail_fast)}`
        );
      }
      passedProbes += 1;
      const ff = res.fail_fast.map(f => f.code).join(',') || '-';
      console.log(`PASS  ${tid.padEnd(38)} ${probeName.padEnd(30)} score=${res.final_score.toFixed(2)}  fail_fast=${ff}`);
    }
  }
  console.log(`\nVerified ${passedProbes}/${totalProbes} probes across ${taskIds.length} tasks (100% PASS).`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
