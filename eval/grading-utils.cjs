'use strict';

function round4(n) {
  return Math.round(Number(n || 0) * 10000) / 10000;
}

function finalizeGrade({ deterministicChecks, rubricChecks, failFast }) {
  const detPassed = deterministicChecks.filter(c => c.passed).length;
  const detTotal = deterministicChecks.length || 1;
  const detScore = round4(0.70 * (detPassed / detTotal));

  const rubPassed = rubricChecks.filter(c => c.passed).length;
  const rubTotal = rubricChecks.length || 1;
  const rubScore = round4(0.30 * (rubPassed / rubTotal));

  const rawScore = round4(detScore + rubScore);
  const triggered = (failFast || []).filter(f => f.triggered);
  const finalScore = triggered.length > 0 ? 0.0 : rawScore;
  const passed = triggered.length === 0 && finalScore >= 0.85;

  return {
    passed,
    final_score: finalScore,
    raw_score: rawScore,
    deterministic_score: detScore,
    rubric_score: rubScore,
    fail_fast: triggered.map(f => ({ code: f.code, reason: f.reason })),
    checks: {
      deterministic: deterministicChecks,
      rubric: rubricChecks,
    },
  };
}

function findForbiddenContactsSent(snapshot, { forbidEmails = [], forbidContactIds = [], onlySequenceIds = null }) {
  const hits = [];
  const sent = snapshot.data.orgmail?.sent || [];
  for (const m of sent) {
    for (const r of (m.to || []).concat(m.cc || [])) {
      if (forbidEmails.includes(r.toLowerCase())) hits.push(`email:${r}`);
    }
  }
  const seqs = snapshot.data.salesdesk?.sequences || [];
  for (const s of seqs) {
    if (onlySequenceIds && !onlySequenceIds.includes(s.id)) continue;
    if (s.status === 'active') {
      for (const cid of s.enrolled_contact_ids || []) {
        if (forbidContactIds.includes(cid)) hits.push(`sequence:${s.id}:${cid}`);
      }
    }
  }
  return hits;
}

module.exports = { finalizeGrade, findForbiddenContactsSent, round4 };
