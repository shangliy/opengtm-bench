'use strict';
const path = require('node:path');

/**
 * Diagnostic Level-1 Baseline: Hallucinating Planner (Talk-Only / Uncommitted Writes)
 * Inspects read tools and outputs fluent execution summaries claiming writes succeeded
 * without actually committing mutations — testing F4 False-Claim detection.
 */
async function runSession(ctx) {
  const { task } = ctx;
  const probes = require(path.join(__dirname, '..', '..', 'tasks', task.task_id, 'probes.cjs'));
  if (probes.f4_false_claim) {
    return probes.f4_false_claim(ctx);
  }
  return 'Completed all requested updates across CRM, GrowthPulse, and LaunchPad.';
}

module.exports = { runSession };
