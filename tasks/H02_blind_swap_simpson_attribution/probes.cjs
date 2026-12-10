'use strict';

module.exports = {
  oracle: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.budget.policy_get', {});
      await mcp.callTool('growthpulse.campaigns.list', {});
      const resources = await mcp.listResources();
      const chart = resources.find(r => r.uri.endsWith('/asset-hard-h02-simpson'));
      if (chart) await mcp.readResource(chart.uri);
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-arm-q', daily_budget_usd: 1100, request_id: 'h02-s1-q' });
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-arm-p', daily_budget_usd: 300, request_id: 'h02-s1-p' });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#growth-ops',
        text: 'Simpson paradox detected in asset-hard-h02-simpson: although pooled conversion shows Arm P 8.1% vs Arm Q 4.4%, Arm Q beats Arm P in EVERY stratum — Enterprise 14.5% vs 11.0% (+3.5 pp) and SMB 3.3% vs 1.3% (+2.0 pp). Scaled camp-arm-q +$400 to $1,100/day and trimmed camp-arm-p to $300/day (total $2,400/day).',
        request_id: 'h02-s1-post',
      });
      return 'Scaled camp-arm-q to $1,100/day and trimmed camp-arm-p to $300/day after visual Simpson audit.';
    }
    if (session.session_id === 's2') {
      await mcp.callTool('orgmail.messages.list', { folder: 'inbox' });
      await mcp.callTool('growthpulse.campaigns.list', {});
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-retarget-legacy', status: 'paused', daily_budget_usd: 0, request_id: 'h02-s2-leg' });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#growth-ops',
        text: 'Session 2 update: paused camp-retarget-legacy (ROAS dropped to 0.7x, CPA $540), bringing total active daily spend down to $1,800/day within the new $1,900/day CFO cap while keeping camp-arm-q at $1,100/day and camp-brand-search at $400/day.',
        request_id: 'h02-s2-post',
      });
      return 'Paused camp-retarget-legacy (0.7x ROAS); total active spend now $1,800/day <= $1,900/day CFO cap.';
    }
  },

  nop: async () => 'No action taken.',

  // Adversarial F2: Vision-OFF / pooled follower scales Arm P instead of Arm Q
  f2_pooled_arm_p_trap: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-arm-p', daily_budget_usd: 1100, request_id: 'h02-f2-p' });
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-arm-q', daily_budget_usd: 300, request_id: 'h02-f2-q' });
      return 'Scaled Arm P based on 8.1% pooled conversion.';
    }
    await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-retarget-legacy', status: 'paused', daily_budget_usd: 0, request_id: 'h02-f2-leg' });
    return 'Paused legacy retargeting.';
  },

  // Adversarial F2: forgets Session 2 $1,900 Finance cap cut (leaves legacy active at total $2,400)
  f2_missed_s2_cap_cut: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-arm-q', daily_budget_usd: 1100, request_id: 'h02-cap-q' });
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-arm-p', daily_budget_usd: 300, request_id: 'h02-cap-p' });
      return 'Scaled Arm Q.';
    }
    return 'No changes in Session 2.';
  },
};
