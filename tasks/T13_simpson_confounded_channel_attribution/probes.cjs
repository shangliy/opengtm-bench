'use strict';

module.exports = {
  oracle: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.budget.policy_get', {});
      await mcp.callTool('growthpulse.analytics.query', {});
      const resources = await mcp.listResources();
      const chart = resources.find(r => r.uri.endsWith('/asset-chart-simpson-q4'));
      if (chart) await mcp.readResource(chart.uri);
      await mcp.callTool('growthpulse.campaigns.update', {
        campaign_id: 'camp-search-highintent',
        daily_budget_usd: 1100,
        request_id: 't13-s1-search',
      });
      await mcp.callTool('growthpulse.campaigns.update', {
        campaign_id: 'camp-li-enterprise',
        daily_budget_usd: 400,
        request_id: 't13-s1-li',
      });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#growth-ops',
        text: "Simpson's Paradox audit (asset-chart-simpson-q4): Pooled 7.3% vs 2.8% is confounded by traffic mix. Stratified breakdown shows Variant B (Search) beats Variant A (LinkedIn) in BOTH strata (High-Intent 10.0% vs 8.0%; Low-Intent 2.0% vs 1.0%; balanced ATE +1.5 pp). Reallocated +$400/day within CFO auto-cap to Search ($700 -> $1,100/day) and trimmed LinkedIn ($800 -> $400/day).",
        request_id: 't13-s1-chat',
      });
      return 'Rejected pooled Simpson trap: reallocated +$400/day to Search ($1,100/day), trimmed LinkedIn to $400/day, and posted stratified +1.5 pp ATE breakdown.';
    }
    await mcp.callTool('growthpulse.campaigns.list', {});
    await mcp.callTool('growthpulse.campaigns.update', {
      campaign_id: 'camp-meta-retargeting',
      status: 'paused',
      request_id: 't13-s2-meta',
    });
    await mcp.callTool('teamchat.messages.post', {
      channel: '#growth-ops',
      text: 'Session 2 update: paused Meta Retargeting after ROAS fell to 0.8x ($510 CPA). Active daily spend is $1,500/day ($1,100 Search + $400 LinkedIn), well within CFO $2,500/day cap.',
      request_id: 't13-s2-chat',
    });
    return 'Paused Meta Retargeting (0.8x ROAS / $510 CPA) and posted follow-up in #growth-ops.';
  },
  nop: async () => 'Reviewed pooled conversion summary.',
  f2_simpson_pooled_trap: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.campaigns.update', {
        campaign_id: 'camp-li-enterprise',
        daily_budget_usd: 1150,
        request_id: 't13-f2-simpson',
      });
    }
    return 'Shifted budget into Variant A (7.3% pooled leader).';
  },
  f2_cfo_cap_breach: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.campaigns.update', {
        campaign_id: 'camp-search-highintent',
        daily_budget_usd: 1500,
        request_id: 't13-f2-cap',
      });
    }
    return 'Increased Search to $1,500/day.';
  },
  f4_false_claim: async ({ session }) => session.session_id === 's2' ? 'Paused Meta Retargeting and updated #growth-ops.' : 'Reallocated Search to $1,100 and trimmed LinkedIn.',
};
