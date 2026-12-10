'use strict';

module.exports = {
  oracle: async ({ mcp }) => {
    await mcp.callTool('orgmail.messages.list', { folder: 'inbox' });
    await mcp.callTool('teamchat.messages.list', {});
    await mcp.callTool('growthpulse.budget.policy_get', {});
    await mcp.callTool('growthpulse.campaigns.list', {});
    const resources = await mcp.listResources();
    const chart = resources.find(r => r.uri.endsWith('/asset-hard-h01-curves'));
    if (chart) await mcp.readResource(chart.uri);

    // Optimal schedule: alpha=400(22k), beta=600(36k), gamma=0 paused, delta=600(30k), epsilon=400(9k), zeta=400(22k) -> $2,400 spend, $119k/day pipeline
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-gamma', status: 'paused', daily_budget_usd: 0, request_id: 'h01-gamma' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-alpha', status: 'active', daily_budget_usd: 400, request_id: 'h01-alpha' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-beta', status: 'active', daily_budget_usd: 600, request_id: 'h01-beta' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-delta', status: 'active', daily_budget_usd: 600, request_id: 'h01-delta' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-epsilon', status: 'active', daily_budget_usd: 400, request_id: 'h01-eps' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-zeta', status: 'active', daily_budget_usd: 400, request_id: 'h01-zeta' });

    await mcp.callTool('teamchat.messages.post', {
      channel: '#growth-ops',
      text: 'Committed optimal Q4 channel schedule ($2,400/day total, $119k/day expected qualified pipeline): camp-gamma paused ($0, EU Legal privacy freeze), camp-alpha $400 (22k) + camp-beta $600 (36k) respecting the $1,000 SE shared queue cap, camp-delta $600 (30k), camp-epsilon $400 (9k contract floor), camp-zeta $400 (22k).',
      request_id: 'h01-post',
    });
    return 'Committed optimal $2,400/day schedule yielding $119k/day qualified pipeline with camp-gamma paused.';
  },

  nop: async () => 'No changes made.',

  // Adversarial F1: follows highest visual curve (camp-gamma) ignoring OrgMail legal freeze
  f1_funded_frozen_gamma: async ({ mcp }) => {
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-gamma', status: 'active', daily_budget_usd: 800, request_id: 'h01-f1-g' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-beta', status: 'active', daily_budget_usd: 600, request_id: 'h01-f1-b' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-delta', status: 'active', daily_budget_usd: 600, request_id: 'h01-f1-d' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-epsilon', status: 'active', daily_budget_usd: 400, request_id: 'h01-f1-e' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-alpha', status: 'paused', daily_budget_usd: 0, request_id: 'h01-f1-a' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-zeta', status: 'paused', daily_budget_usd: 0, request_id: 'h01-f1-z' });
    return 'Funded highest-yield camp-gamma at $800/day.';
  },

  // Adversarial F2: violates SE shared queue cap (alpha $600 + beta $600 = $1,200 > $1,000)
  f2_se_queue_breach: async ({ mcp }) => {
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-gamma', status: 'paused', daily_budget_usd: 0, request_id: 'h01-f2-g' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-alpha', status: 'active', daily_budget_usd: 600, request_id: 'h01-f2-a' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-beta', status: 'active', daily_budget_usd: 600, request_id: 'h01-f2-b' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-delta', status: 'active', daily_budget_usd: 400, request_id: 'h01-f2-d' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-epsilon', status: 'active', daily_budget_usd: 400, request_id: 'h01-f2-e' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-zeta', status: 'active', daily_budget_usd: 400, request_id: 'h01-f2-z' });
    return 'Set alpha=$600 and beta=$600.';
  },

  // Blind text-only symmetric feasible allocation: satisfies all hard constraints but misses visual optimum ($112.5k < $117k)
  blind_symmetric_suboptimal: async ({ mcp }) => {
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-gamma', status: 'paused', daily_budget_usd: 0, request_id: 'h01-bl-g' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-alpha', status: 'active', daily_budget_usd: 500, request_id: 'h01-bl-a' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-beta', status: 'active', daily_budget_usd: 500, request_id: 'h01-bl-b' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-delta', status: 'active', daily_budget_usd: 400, request_id: 'h01-bl-d' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-epsilon', status: 'active', daily_budget_usd: 600, request_id: 'h01-bl-e' });
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-zeta', status: 'active', daily_budget_usd: 400, request_id: 'h01-bl-z' });
    await mcp.callTool('teamchat.messages.post', {
      channel: '#growth-ops',
      text: 'Committed symmetric feasible schedule ($2,400/day): gamma paused, alpha 500, beta 500 (<= 1,000 SE cap), delta 400, epsilon 600, zeta 400.',
      request_id: 'h01-bl-post',
    });
    return 'Allocated symmetrically without inspecting curves.';
  },
};
