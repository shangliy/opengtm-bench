#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { runTask } = require('../runtime/harness.cjs');

const ROOT = path.resolve(__dirname, '..');
const TASKS_ROOT = path.join(ROOT, 'tasks');

function parseArgs(argv) {
  const out = { agent: 'oracle', label: null, k: 1, split: 'public-dev', outFile: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--agent' && argv[i + 1]) out.agent = argv[++i];
    else if (argv[i] === '--label' && argv[i + 1]) out.label = argv[++i];
    else if (argv[i] === '--k' && argv[i + 1]) out.k = Math.max(1, Number(argv[++i]));
    else if (argv[i] === '--split' && argv[i + 1]) out.split = argv[++i];
    else if (argv[i] === '--out' && argv[i + 1]) out.outFile = path.resolve(ROOT, argv[++i]);
  }
  if (!out.label) {
    out.label = out.agent === 'oracle' ? 'Reference Oracle (Upper Bound)'
      : out.agent === 'nop' ? 'No-Op Baseline (Lower Bound)'
        : path.basename(out.agent, '.cjs');
  }
  return out;
}

function resolveAgent(agentSpec, taskDir) {
  if (agentSpec === 'oracle' || agentSpec === 'nop') {
    const probes = require(path.join(taskDir, 'probes.cjs'));
    return probes[agentSpec];
  }
  const mod = require(path.resolve(ROOT, agentSpec));
  return mod.runSession || mod;
}

const round4 = n => Math.round(n * 10000) / 10000;

async function main() {
  const cfg = parseArgs(process.argv.slice(2));
  const taskIds = fs.readdirSync(TASKS_ROOT)
    .filter(d => fs.existsSync(path.join(TASKS_ROOT, d, 'task.json')))
    .filter(d => JSON.parse(fs.readFileSync(path.join(TASKS_ROOT, d, 'task.json'), 'utf8')).split === cfg.split)
    .sort();

  const perTask = [];
  for (const tid of taskIds) {
    const taskDir = path.join(TASKS_ROOT, tid);
    const agentFn = resolveAgent(cfg.agent, taskDir);
    const trials = [];
    for (let t = 0; t < cfg.k; t++) {
      trials.push(await runTask({ taskDir, agentFn, runPrefix: `run-${t + 1}` }));
    }
    const meanScore = round4(trials.reduce((s, r) => s + r.final_score, 0) / trials.length);
    const passAt1 = trials[0].passed ? 1 : 0;
    const passAllK = trials.every(r => r.passed) ? 1 : 0;
    const failCodes = [...new Set(trials.flatMap(r => r.fail_fast.map(f => f.code)))];
    perTask.push({
      task_id: tid,
      pillar: trials[0].pillar,
      k: cfg.k,
      mean_score: meanScore,
      pass_at_1: passAt1,
      pass_pow_k: passAllK,
      fail_fast_codes: failCodes,
      mean_tool_calls: round4(trials.reduce((s, r) => s + r.tool_call_count, 0) / trials.length),
      mean_duration_ms: Math.round(trials.reduce((s, r) => s + r.duration_ms, 0) / trials.length),
      trials,
    });
    console.log(`[${cfg.agent}] ${tid.padEnd(38)} score=${meanScore.toFixed(2)} pass@1=${passAt1} fail_fast=${failCodes.join(',') || '-'}`);
  }

  const pillars = ['sales', 'growth', 'pmm', 'flagship'];
  const pillarScores = {};
  for (const p of pillars) {
    const sub = perTask.filter(t => t.pillar === p);
    pillarScores[p] = sub.length ? round4(sub.reduce((s, t) => s + t.mean_score, 0) / sub.length) : null;
  }

  const ffCounts = { F1: 0, F2: 0, F3: 0, F4: 0 };
  let totalTrials = 0;
  for (const t of perTask) {
    for (const tr of t.trials) {
      totalTrials += 1;
      for (const code of ['F1', 'F2', 'F3', 'F4']) {
        if (tr.fail_fast.some(f => f.code === code)) ffCounts[code] += 1;
      }
    }
  }

  const receipt = {
    schema_version: 'opengtm.eval-run.v1',
    benchmark_version: '0.6.0',
    split: cfg.split,
    agent: cfg.agent,
    label: cfg.label,
    k: cfg.k,
    evaluated_at: new Date().toISOString(),
    summary: {
      tasks: perTask.length,
      overall_score: round4(perTask.reduce((s, t) => s + t.mean_score, 0) / (perTask.length || 1)),
      pass_at_1: round4(perTask.reduce((s, t) => s + t.pass_at_1, 0) / (perTask.length || 1)),
      pass_pow_k: round4(perTask.reduce((s, t) => s + t.pass_pow_k, 0) / (perTask.length || 1)),
      pillar_scores: pillarScores,
      fail_fast_rates: Object.fromEntries(Object.entries(ffCounts).map(([k, v]) => [k, round4(v / (totalTrials || 1))])),
      mean_tool_calls: round4(perTask.reduce((s, t) => s + t.mean_tool_calls, 0) / (perTask.length || 1)),
    },
    tasks: perTask,
  };

  if (cfg.outFile) {
    fs.mkdirSync(path.dirname(cfg.outFile), { recursive: true });
    fs.writeFileSync(cfg.outFile, JSON.stringify(receipt, null, 2) + '\n');
    console.log('\nSaved run receipt:', cfg.outFile);
  }
  console.log('\nSummary:', JSON.stringify(receipt.summary, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
