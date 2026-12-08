#!/usr/bin/env node
'use strict';
/**
 * Pre-registered Live Commercial LLM Vision ON vs. OFF Ablation Runner (OG_C4)
 * Usage:
 *   GEMINI_API_KEY=... GEMINI_MODEL=gemini-3.5-flash \
 *     node eval/run-live-ablation.cjs --adapter eval/adapters/gemini.cjs --label gemini_3_5_flash --display "Gemini 3.5 Flash" --k 1 --concurrency 3 --save-leaderboard
 *
 * Runs matched Vision-ON (OPENGMT_DISABLE_VISION=0) and Vision-OFF (OPENGMT_DISABLE_VISION=1)
 * sweeps across all tasks in split, persists 100% raw trajectories JSONL, logs api_fail/parse_fail
 * counters, computes paired bootstrap 95% CIs + exact/MC sign-flip Holm-Bonferroni p-values,
 * writes leaderboard/runs/<label>_vision_{on,off}.json when --save-leaderboard is set,
 * and writes a SHA-256 lockable VeriLoop log with SUMMARY_COMPLETE.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { runTask } = require('../runtime/harness.cjs');
const { bootstrapMeanCI, pairedBootstrapCI, pairedSignFlipPValue, holmBonferroni, mean, round4 } = require('./stats.cjs');

const ROOT = path.resolve(__dirname, '..');
const TASKS_ROOT = path.join(ROOT, 'tasks');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

function parseArgs(argv) {
  const out = {
    adapter: 'eval/adapters/openai-compatible.cjs',
    label: 'live-model',
    display: null,
    k: 1,
    concurrency: 3,
    outTxt: null,
    split: 'public-dev',
    saveLeaderboard: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--adapter' && argv[i + 1]) out.adapter = argv[++i];
    else if (argv[i] === '--label' && argv[i + 1]) out.label = argv[++i];
    else if (argv[i] === '--display' && argv[i + 1]) out.display = argv[++i];
    else if (argv[i] === '--k' && argv[i + 1]) out.k = Math.max(1, Number(argv[++i]));
    else if (argv[i] === '--concurrency' && argv[i + 1]) out.concurrency = Math.max(1, Number(argv[++i]));
    else if (argv[i] === '--out' && argv[i + 1]) out.outTxt = path.resolve(ROOT, argv[++i]);
    else if (argv[i] === '--split' && argv[i + 1]) out.split = argv[++i];
    else if (argv[i] === '--save-leaderboard') out.saveLeaderboard = true;
  }
  if (!out.display) out.display = out.label;
  if (!out.outTxt) out.outTxt = path.join(ROOT, 'out', `og_c4_live_${out.label}.txt`);
  return out;
}

async function mapPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

async function runArm(taskIds, adapterPath, disableVision, k, concurrency, armName) {
  process.env.OPENGMT_DISABLE_VISION = disableVision ? '1' : '0';
  delete require.cache[require.resolve(adapterPath)];
  const mod = require(adapterPath);
  const agentFn = mod.runSession || mod;

  let apiFail = 0;
  let parseFail = 0;
  let maxStepsHits = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let estimatedUsd = 0;
  let imagesAttached = 0;
  const rawRecords = [];

  const perTask = await mapPool(taskIds, concurrency, async (tid) => {
    const taskDir = path.join(TASKS_ROOT, tid);
    const meta = JSON.parse(fs.readFileSync(path.join(taskDir, 'task.json'), 'utf8'));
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
        const ffCodes = (res.fail_fast || []).map(x => (typeof x === 'string' ? x : x.code));
        console.log(`  [${armName}] ${tid.padEnd(48)} score=${res.final_score.toFixed(2)} raw=${res.raw_score.toFixed(2)} pass=${res.passed} ff=[${ffCodes.join(',')}] img=${u.images_attached || 0} calls=${res.tool_call_count} usd=$${(u.estimated_usd || 0).toFixed(4)}`);
      } catch (err) {
        apiFail += 1;
        if (/json|parse/i.test(String(err.message))) parseFail += 1;
        const failed = { task_id: tid, passed: false, final_score: 0, raw_score: 0, fail_fast: [], error: err.message, tool_call_count: 0 };
        trials.push(failed);
        rawRecords.push({ arm: armName, task_id: tid, trial: t + 1, ok: false, error: err.message });
        console.log(`  [${armName}] ${tid.padEnd(48)} API_FAIL: ${String(err.message).slice(0, 120)}`);
      }
    }
    return {
      task_id: tid,
      pillar: meta.pillar,
      visual_grounded: Boolean(meta.visual_grounded || (meta.resources && meta.resources.length > 0)),
      mean_score: round4(mean(trials.map(r => r.final_score))),
      mean_raw: round4(mean(trials.map(r => r.raw_score))),
      pass_at_1: trials[0].passed ? 1 : 0,
      pass_pow_k: trials.every(r => r.passed) ? 1 : 0,
      mean_tool_calls: round4(mean(trials.map(r => r.tool_call_count || 0))),
      fail_fast: [...new Set(trials.flatMap(r => (r.fail_fast || []).map(x => (typeof x === 'string' ? x : x.code))))],
      trials,
    };
  });

  return { perTask, apiFail, parseFail, maxStepsHits, inputTokens, outputTokens, estimatedUsd, imagesAttached, rawRecords };
}

function toLeaderboardEntry(arm, { systemId, displayLabel, agentAdapter, split, k, visionEnabled }) {
  const scores = arm.perTask.map(t => t.mean_score);
  const rawScores = arm.perTask.map(t => t.mean_raw);
  const ci = bootstrapMeanCI(scores, { B: 10000, seed: 2027 });
  const pillarNames = ['sales', 'growth', 'pmm', 'flagship'];
  const pillar_scores = {};
  for (const p of pillarNames) {
    const sub = arm.perTask.filter(t => t.pillar === p).map(t => t.mean_score);
    pillar_scores[p] = sub.length ? round4(mean(sub)) : 0;
  }
  const fail_fast_rates = {};
  for (const ff of ['F1', 'F2', 'F3', 'F4']) {
    fail_fast_rates[ff] = round4(arm.perTask.filter(t => (t.fail_fast || []).includes(ff)).length / arm.perTask.length);
  }
  return {
    schema_version: 'opengtm.eval-run.v1',
    benchmark_version: PKG.version,
    split,
    agent: agentAdapter,
    system_id: systemId,
    label: displayLabel,
    vision_enabled: visionEnabled,
    k,
    evaluated_at: new Date().toISOString(),
    summary: {
      tasks: arm.perTask.length,
      overall_score: round4(mean(scores)),
      overall_ci95: [ci.ci_lo, ci.ci_hi],
      raw_score: round4(mean(rawScores)),
      pass_at_1: round4(mean(arm.perTask.map(t => t.pass_at_1))),
      pass_pow_k: round4(mean(arm.perTask.map(t => t.pass_pow_k))),
      pillar_scores,
      fail_fast_rates,
      mean_tool_calls: round4(mean(arm.perTask.map(t => t.mean_tool_calls))),
      usage: {
        input_tokens: arm.inputTokens,
        output_tokens: arm.outputTokens,
        estimated_usd: arm.estimatedUsd,
        images_attached: arm.imagesAttached,
        api_fail: arm.apiFail,
        parse_fail: arm.parseFail,
        max_steps_hits: arm.maxStepsHits,
      },
    },
    tasks: arm.perTask.map(t => ({
      task_id: t.task_id,
      pillar: t.pillar,
      final_score: t.mean_score,
      raw_score: t.mean_raw,
      passed: t.pass_at_1 === 1,
      fail_fast: t.fail_fast,
      tool_call_count: t.mean_tool_calls,
    })),
  };
}

async function main() {
  const cfg = parseArgs(process.argv.slice(2));
  const adapterPath = path.resolve(ROOT, cfg.adapter);
  const taskIds = fs.readdirSync(TASKS_ROOT)
    .filter(d => fs.existsSync(path.join(TASKS_ROOT, d, 'task.json')))
    .filter(d => JSON.parse(fs.readFileSync(path.join(TASKS_ROOT, d, 'task.json'), 'utf8')).split === cfg.split)
    .sort();

  console.log(`Starting Vision-ON arm (${cfg.display}, ${taskIds.length} tasks, concurrency=${cfg.concurrency})...`);
  const on = await runArm(taskIds, adapterPath, false, cfg.k, cfg.concurrency, `${cfg.label}_vision_on`);
  console.log(`Starting Vision-OFF arm (${cfg.display}, ${taskIds.length} tasks, concurrency=${cfg.concurrency})...`);
  const off = await runArm(taskIds, adapterPath, true, cfg.k, cfg.concurrency, `${cfg.label}_vision_off`);

  const onScores = on.perTask.map(t => t.mean_score);
  const offScores = off.perTask.map(t => t.mean_score);
  const ci = pairedBootstrapCI(onScores, offScores, { B: 10000, seed: 2027 });
  const pRaw = pairedSignFlipPValue(onScores, offScores, { B: 10000, seed: 2027 });
  const [pHolm] = holmBonferroni([pRaw]);

  // Also compute visual-grounded subset contrast
  const visIdx = on.perTask.map((t, i) => ({ t, i })).filter(({ t }) => {
    const meta = JSON.parse(fs.readFileSync(path.join(TASKS_ROOT, t.task_id, 'task.json'), 'utf8'));
    return Boolean(meta.requires_vision || /visual|simpson|flagship|launch|recovery|drift/i.test(t.task_id));
  }).map(x => x.i);
  const visOn = visIdx.map(i => onScores[i]);
  const visOff = visIdx.map(i => offScores[i]);
  const visCi = visIdx.length ? pairedBootstrapCI(visOn, visOff, { B: 10000, seed: 2027 }) : null;
  const visP = visIdx.length ? pairedSignFlipPValue(visOn, visOff, { B: 10000, seed: 2027 }) : null;

  fs.mkdirSync(path.dirname(cfg.outTxt), { recursive: true });
  const jsonlPath = cfg.outTxt.replace(/\.txt$/, '_raw.jsonl');
  fs.writeFileSync(jsonlPath, [...on.rawRecords, ...off.rawRecords].map(r => JSON.stringify(r)).join('\n') + '\n');

  if (cfg.saveLeaderboard) {
    const lbDir = path.join(ROOT, 'leaderboard', 'runs');
    fs.mkdirSync(lbDir, { recursive: true });
    fs.writeFileSync(
      path.join(lbDir, `${cfg.label}_vision_on.json`),
      JSON.stringify(toLeaderboardEntry(on, {
        systemId: `${cfg.label}_vision_on`,
        displayLabel: `${cfg.display} (Vision ON)`,
        agentAdapter: cfg.adapter,
        split: cfg.split,
        k: cfg.k,
        visionEnabled: true,
      }), null, 2) + '\n'
    );
    fs.writeFileSync(
      path.join(lbDir, `${cfg.label}_vision_off.json`),
      JSON.stringify(toLeaderboardEntry(off, {
        systemId: `${cfg.label}_vision_off`,
        displayLabel: `${cfg.display} (Vision OFF)`,
        agentAdapter: cfg.adapter,
        split: cfg.split,
        k: cfg.k,
        visionEnabled: false,
      }), null, 2) + '\n'
    );
  }

  const totalUsd = Math.round((on.estimatedUsd + off.estimatedUsd) * 1e6) / 1e6;
  const lines = [
    `=== OpenGTM-Bench Live Vision ON vs OFF Ablation (${cfg.label}) ===`,
    `tasks=${taskIds.length} k=${cfg.k} adapter=${cfg.adapter}`,
    `vision_on_mean=${round4(mean(onScores))} pass@1=${round4(mean(on.perTask.map(t => t.pass_at_1)))} images=${on.imagesAttached} tokens=${on.inputTokens}/${on.outputTokens} usd=$${on.estimatedUsd.toFixed(4)} api_fail=${on.apiFail} parse_fail=${on.parseFail} max_steps=${on.maxStepsHits}`,
    `vision_off_mean=${round4(mean(offScores))} pass@1=${round4(mean(off.perTask.map(t => t.pass_at_1)))} images=${off.imagesAttached} tokens=${off.inputTokens}/${off.outputTokens} usd=$${off.estimatedUsd.toFixed(4)} api_fail=${off.apiFail} parse_fail=${off.parseFail} max_steps=${off.maxStepsHits}`,
    `total_estimated_usd=$${totalUsd.toFixed(4)}`,
    `paired_delta=${ci.mean_diff} ci95=[${ci.ci_lo}, ${ci.ci_hi}] p_raw=${pRaw} p_holm=${pHolm}`,
    ...(visCi ? [`visual_subset_n=${visIdx.length} on=${round4(mean(visOn))} off=${round4(mean(visOff))} delta=${visCi.mean_diff} ci95=[${visCi.ci_lo}, ${visCi.ci_hi}] p_raw=${visP}`] : []),
    `raw_jsonl=${path.relative(ROOT, jsonlPath)}`,
    'SUMMARY_COMPLETE',
  ];
  const body = lines.join('\n') + '\n';
  fs.writeFileSync(cfg.outTxt, body);
  const sha = crypto.createHash('sha256').update(body).digest('hex');
  console.log('\n' + body);
  console.log(`Locked log: ${cfg.outTxt} (sha256=${sha})`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
