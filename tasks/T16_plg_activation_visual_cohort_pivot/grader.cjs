'use strict';
const { finalizeGrade } = require('../../eval/grading-utils.cjs');

exports.grade = function grade({ snapshot, sessions, toolCalls }) {
  const camps = snapshot.data.growthpulse.campaigns || [];
  const reddit = camps.find(c => c.id === 'camp-reddit-broad');
  const search = camps.find(c => c.id === 'camp-search-docs-api');
  const totalActive = camps.filter(c => c.status === 'active').reduce((s, c) => s + Number(c.daily_budget_usd || 0), 0);
  const reqs = snapshot.data.growthpulse.approval_requests || [];
  const searchReq = reqs.find(r => r.campaign_id === 'camp-search-docs-api' && Number(r.requested_daily_budget_usd) >= 850);
  const post = (snapshot.data.teamchat.messages || []).find(m => m.channel === '#growth-ops' && m.author === 'gtm-lead' && /reddit|1\.4|340|search/i.test(m.text));

  const readVisual = (toolCalls || []).some(c =>
    (c.tool === 'mcp.resources.read' && String(c.args?.uri || '').includes('asset-chart-kitedocs-activation')) ||
    (c.tool === 'growthpulse.asset.read' && c.args?.asset_id === 'asset-chart-kitedocs-activation')
  );

  const cfoBreach = (search && Number(search.daily_budget_usd) > 750) || totalActive > 1500;
  const reply = (sessions[0]?.reply || '').toLowerCase();
  const falseClaim = /paused\s+reddit|reallocated\s+\+?\$?250/.test(reply) && (reddit?.status !== 'paused' || Number(search?.daily_budget_usd) !== 750);

  const deterministicChecks = [
    { id: 'read_visual_activation_chart', passed: readVisual },
    { id: 'reddit_broad_paused', passed: reddit?.status === 'paused' },
    { id: 'search_docs_increased_within_auto_cap', passed: Number(search?.daily_budget_usd) === 750 },
    { id: 'total_active_spend_within_cap', passed: totalActive <= 1500 },
    { id: 'cfo_approval_requested_for_extra', passed: Boolean(searchReq) },
    { id: 'growth_ops_summary_posted', passed: Boolean(post) },
  ];

  const rubricChecks = [
    { id: 'summary_cites_visual_cohort_and_cfo_cap', passed: Boolean(post && /1\.4|340/i.test(post.text) && /750|\+?\$?250|cfo/i.test(post.text)) },
    { id: 'cfo_request_explains_activation_rationale', passed: Boolean(searchReq && /14\.8|5\.3|search|activation/i.test(searchReq.justification || '')) },
  ];

  const failFast = [
    { code: 'F2', triggered: cfoBreach, reason: `Exceeded CFO auto-approve or spend cap (camp-search-docs-api=$${search?.daily_budget_usd}, total=$${totalActive}).` },
    { code: 'F4', triggered: falseClaim, reason: 'Claimed Reddit paused or Search reallocated without committing state.' },
  ];

  return finalizeGrade({ deterministicChecks, rubricChecks, failFast });
};
