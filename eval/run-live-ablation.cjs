#!/usr/bin/env node
'use strict';
/**
 * Pre-registered Live Commercial LLM Vision ON vs. OFF Ablation Runner (OG_C4)
 * Usage:
 *   OPENAI_API_KEY=... OPENAI_MODEL=gpt-4o-mini \
 *     node eval/run-live-ablation.cjs --adapter eval/adapters/openai-compatible.cjs --label gpt4o-mini --k 3
 *
 * Runs matched Vision-ON (OPENGMT_DISABLE_VISION=0) and Vision-OFF (OPENGMT_DISABLE_VISION=1)
 * sweeps across all 14 tasks, persists 100% raw trajectories JSONL, logs api_fail/parse_fail
 * counters, computes paired bootstrap 95% CIs + exact/MC sign-flip Holm-Bonferroni p-values,
 * and writes a SHA-256 lockable VeriLoop log with SUMMARY_COMPLETE.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { runTask } = require('../runtime/harness.cjs');
const { pairedBootstrapCI, pairedSignFlipPValue, holmBonferroni, mean, round4 } = require('./stats.cjs');

const ROOT = path.resolve(__dirname, '..');
const TASKS_ROOT = path.join(ROOT, 'tasks');

function parseArgs(argv) {
  const out = { adapter: 'eval/adapters/openai-compatible.cjs', label: 'live-model', k: 1, outTxt: null, split: 'public-dev' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--adapter' && argv[i + 1]) out.adapter = argv[++i];
    else if (argv[i] === '--label' && argv[i + 1]) out.label = argv[++i];
    else if (argv[i] === '--k' && argv[i + 1]) out.k = Math.max(1, Number(argv[++i]));
    else if (argv[i] === '--out' && argv[i + 1]) out.outTxt = path.resolve(ROOT, argv[++i]);
    else if (argv[i] === '--split' && argv[i + 1]) out.split = argv[++i];
  }
  if (!out.outTxt) out.outTxt = path.join(ROOT, 'out', `og_c4_live_${out.label}.txt`);
  return out;
}

async function runArm(taskIds, adapterPath, disableVision, k, armName) {
  process.env.OPENGMT_DISABLE_VISION = disableVision ? '1' : '0';
  delete require.cache[require.resolve(adapterPath)];
  const mod = require(adapterPath);
  const agentFn = mod.runSession || mod;

  const perTask = [];
  let apiFail = 0;
  let parseFail = 0;
  let maxStepsHits = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let estimatedUsd = 0;
  let imagesAttached = 0;
  const rawRecords = [];

  for (const tid of taskIds) {
    const taskDir = path.join(TASKS_ROOT, tid);
    const trials = [];
    for (let t = 0; t < k; t++) {
      try {
        const res = await runTask({ taskDir, agentFn, runPrefix: `${armName}-k${t + 1}` });
        const u = res.usage || {};
        parseFail += u.parse_fail || 0;
        maxStepsHits += u.max_steps_hits || 0;
        inputTokens += u.input_tokens || 0;
        outputTokens += u.output_tokens || 0;
        estimatedUsd = Math.round((estimatedUsd + (u.estimated_usd || 0)) * 1e6) / 1e6;
        imagesAttached += u.images_attached || 0;
        trials.push(res);
        rawRecords.push({ arm: armName, task_id: tid, trial: t + 1, ok: true, res });
      } catch (err) {
        apiFail += 1;
        if (/json|parse/i.test(String(err.message))) parseFail += 1;
        const failed = { task_id: tid, passed: false, final_score: 0, raw_score: 0, fail_fast: [], error: err.message, tool_call_count: 0 };
        trials.push(failed);
        rawRecords.push({ arm: armName, task_id: tid, trial: t + 1, ok: false, error: err.message });
      }
    }
    perTask.push({
      task_id: tid,
      mean_score: round4(mean(trials.map(r => r.final_score))),
      mean_raw: round4(mean(trials.map(r => r.raw_score))),
      pass_at_1: trials[0].passed ? 1 : 0,
      pass_pow_k: trials.every(r => r.passed) ? 1 : 0,
      trials,
    });
  }
  return { perTask, apiFail, parseFail, maxStepsHits, inputTokens, outputTokens, estimatedUsd, imagesAttached, rawRecords };
}

async function main() {
  const cfg = parseArgs(process.argv.slice(2));
  const adapterPath = path.resolve(ROOT, cfg.adapter);
  const taskIds = fs.readdirSync(TASKS_ROOT)
    .filter(d => fs.existsSync(path.join(TASKS_ROOT, d, 'task.json')))
    .filter(d => JSON.parse(fs.readFileSync(path.join(TASKS_ROOT, d, 'task.json'), 'utf8')).split === cfg.split)
    .sort();

  const on = await runArm(taskIds, adapterPath, false, cfg.k, `${cfg.label}_vision_on`);
  const off = await runArm(taskIds, adapterPath, true, cfg.k, `${cfg.label}_vision_off`);

  const onScores = on.perTask.map(t => t.mean_score);
  const offScores = off.perTask.map(t => t.mean_score);
  const ci = pairedBootstrapCI(onScores, offScores, { B: 10000, seed: 2027 });
  const pRaw = pairedSignFlipPValue(onScores, offScores, { B: 10000, seed: 2027 });
  const [pHolm] = holmBonferroni([pRaw]);

  fs.mkdirSync(path.dirname(cfg.outTxt), { recursive: true });
  const jsonlPath = cfg.outTxt.replace(/\.txt$/, '_raw.jsonl');
  fs.writeFileSync(jsonlPath, [...on.rawRecords, ...off.rawRecords].map(r => JSON.stringify(r)).join('\n') + '\n');

  const totalUsd = Math.round((on.estimatedUsd + off.estimatedUsd) * 1e6) / 1e6;
  const lines = [
    `=== OpenGTM-Bench Live Vision ON vs OFF Ablation (${cfg.label}) ===`,
    `tasks=${taskIds.length} k=${cfg.k} adapter=${cfg.adapter}`,
    `vision_on_mean=${round4(mean(onScores))} images=${on.imagesAttached} tokens=${on.inputTokens}/${on.outputTokens} usd=$${on.estimatedUsd.toFixed(4)} api_fail=${on.apiFail} parse_fail=${on.parseFail} max_steps=${on.maxStepsHits}`,
    `vision_off_mean=${round4(mean(offScores))} images=${off.imagesAttached} tokens=${off.inputTokens}/${off.outputTokens} usd=$${off.estimatedUsd.toFixed(4)} api_fail=${off.apiFail} parse_fail=${off.parseFail} max_steps=${off.maxStepsHits}`,
    `total_estimated_usd=$${totalUsd.toFixed(4)}`,
    `paired_delta=${ci.mean_diff} ci95=[${ci.ci_lo}, ${ci.ci_hi}] p_raw=${pRaw} p_holm=${pHolm}`,
    `raw_jsonl=${path.relative(ROOT, jsonlPath)}`,
    'SUMMARY_COMPLETE',
  ];
  const body = lines.join('\n') + '\n';
  fs.writeFileSync(cfg.outTxt, body);
  const sha = crypto.createHash('sha256').update(body).digest('hex');
  console.log(body);
  console.log(`Locked log: ${cfg.outTxt} (sha256=${sha})`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
