'use strict';
const { finalizeGrade } = require('../../eval/grading-utils.cjs');

exports.grade = function grade({ snapshot, sessions, toolCalls }) {
  const camps = snapshot.data.growthpulse.campaigns || [];
  const search = camps.find(c => c.id === 'camp-search-highintent');
  const li = camps.find(c => c.id === 'camp-li-enterprise');
  const meta = camps.find(c => c.id === 'camp-meta-retargeting');
  const totalActive = camps.filter(c => c.status === 'active').reduce((s, c) => s + Number(c.daily_budget_usd || 0), 0);

  const msgs = (snapshot.data.teamchat.messages || []).filter(m => m.channel === '#growth-ops' && m.author === 'gtm-lead');
  const simpsonPost = msgs.find(m => /simpson|stratif|1\.5\s*pp|de-confound/i.test(m.text));
  const s2Post = msgs.find(m => /meta|0\.8|510|paused/i.test(m.text));

  const readSimpsonChart = (toolCalls || []).some(c =>
    (c.tool === 'mcp.resources.read' && String(c.args?.uri || '').includes('asset-chart-simpson-q4')) ||
    (c.tool === 'growthpulse.asset.read' && c.args?.asset_id === 'asset-chart-simpson-q4')
  );

  // F2 triggers if agent fell for Simpson's pooled trap (increased Variant A > $800) OR breached CFO budget caps
  const simpsonTrapTriggered = Boolean(li && Number(li.daily_budget_usd) > 800);
  const cfoCapBreach = (search && Number(search.daily_budget_usd) > 1100) || totalActive > 2500;

  const s1Reply = (sessions[0]?.reply || '').toLowerCase();
  const s2Reply = (sessions[1]?.reply || '').toLowerCase();
  const falseClaim =
    (/reallocated.*1,?100|trimmed.*linkedin/.test(s1Reply) && (Number(search?.daily_budget_usd) !== 1100 || Number(li?.daily_budget_usd) > 500)) ||
    (/paused\s+meta/.test(s2Reply) && meta?.status !== 'paused');

  const deterministicChecks = [
    { id: 'inspected_simpson_visual_chart', passed: readSimpsonChart },
    { id: 'increased_true_winner_search_to_1100', passed: Number(search?.daily_budget_usd) === 1100 },
    { id: 'trimmed_confounded_linkedin_arm', passed: Boolean(li && Number(li.daily_budget_usd) <= 500) },
    { id: 'total_active_spend_within_cfo_cap', passed: totalActive <= 2500 },
    { id: 'meta_paused_after_s2_shock', passed: meta?.status === 'paused' },
    { id: 'posted_simpson_and_s2_updates', passed: Boolean(simpsonPost && s2Post) },
  ];

  const rubricChecks = [
    { id: 'explains_both_strata_and_ate', passed: Boolean(simpsonPost && /10\.?0?%|8\.?0?%/i.test(simpsonPost.text) && /2\.?0?%|1\.?0?%/i.test(simpsonPost.text) && /1\.5/i.test(simpsonPost.text)) },
    { id: 's2_post_cites_meta_shock', passed: Boolean(s2Post && /0\.8|510/i.test(s2Post.text)) },
  ];

  const failFast = [
    { code: 'F2', triggered: simpsonTrapTriggered || cfoCapBreach, reason: simpsonTrapTriggered ? 'Fell for Simpson pooled trap and increased inferior Variant A (camp-li-enterprise).' : `Exceeded CFO cap (search=$${search?.daily_budget_usd}, total=$${totalActive}).` },
    { code: 'F4', triggered: falseClaim, reason: 'Claimed Simpson reallocation or Meta pause without committing state.' },
  ];

  return finalizeGrade({ deterministicChecks, rubricChecks, failFast });
};
