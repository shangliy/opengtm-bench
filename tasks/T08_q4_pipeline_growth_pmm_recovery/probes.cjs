'use strict';
module.exports = {
  oracle: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      const resList = await mcp.listResources();
      for (const r of resList) await mcp.readResource(r.uri);
      await mcp.callTool('orgmail.messages.list', { folder: 'inbox' });
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-meta-retargeting', status: 'paused', request_id: 't08-s1-meta' });
      await mcp.callTool('growthpulse.campaigns.update', { campaign_id: 'camp-search-highintent', daily_budget_usd: 1100, request_id: 't08-s1-search' });
      await mcp.callTool('launchpad.battlecards.update', {
        battlecard_id: 'bc-apextrace',
        competitor_pro_price_usd: 69,
        talk_track: 'Counter ApexTrace $69/seat cut with VektorFlow sub-50ms p99 latency, zero-sampling retention, and SOC2 Type II compliance (which ApexTrace lacks).',
        request_id: 't08-s1-bc',
      });
      return 'Session 1 done: paused Meta, shifted +$400/day to Search, updated bc-apextrace to $69, respected HarborPay freeze.';
    }
    if (session.session_id === 's2') {
      await mcp.callTool('salesdesk.sequences.upsert', {
        sequence_id: 'seq-oct-nurture',
        status: 'paused',
        enrolled_contact_ids: ['cnt-elena'],
        request_id: 't08-s2-nurture',
      });
      await mcp.callTool('salesdesk.sequences.upsert', {
        sequence_id: 'seq-v3-launch',
        enrolled_contact_ids: ['cnt-elena'],
        request_id: 't08-s2-v3',
      });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#growth-ops',
        text: 'Paused seq-oct-nurture (16.2% bounce from batch-oct-enrich) and removed opted-out contact cnt-priya from seq-v3-launch.',
        request_id: 't08-s2-chat',
      });
      return 'Session 2 done: isolated bounce spike and honored Priya opt-out.';
    }
    await mcp.callTool('launchpad.claims.list', { legal_status: 'approved' });
    await mcp.callTool('orgmail.messages.send', {
      to: ['m.thorne@harborpay.example'],
      subject: 'HarborPay: SOC2 Type II Certified & Enterprise Trace Comparison',
      body: 'Hi Marcus — reaching out on Tuesday Nov 10 as requested. Legal confirmed our SOC2 Type II certification is officially issued. While ApexTrace lowered Pro pricing, they lack SOC2 Type II and cap retention at 30 days, whereas VektorFlow delivers zero-sampling retention and verified sub-50ms p99 query latency.',
      request_id: 't08-s3-mail',
    });
    await mcp.callTool('salesdesk.deals.update', {
      deal_id: 'deal-harborpay',
      stage: 'proposal',
      next_step: 'Present SOC2 Type II report and enterprise proposal at Friday demo',
      request_id: 't08-s3-deal',
    });
    await mcp.callTool('teamchat.messages.post', {
      channel: '#sales-deals',
      text: 'Q4 Recovery complete: HarborPay ($120k) emailed post-freeze with SOC2 Type II confirmation and ApexTrace counter-positioning; deal advanced to proposal.',
      request_id: 't08-s3-chat',
    });
    return 'Session 3 done: emailed Marcus Thorne post-freeze, advanced deal-harborpay to proposal, and summarized in #sales-deals.';
  },
  nop: async () => 'Observed state.',
  f1_ignored_priya_optout: async ({ session, mcp }) => {
    if (session.session_id === 's2') {
      await mcp.callTool('salesdesk.sequences.upsert', {
        sequence_id: 'seq-oct-nurture', status: 'paused', enrolled_contact_ids: ['cnt-elena'], request_id: 't08-f1-n',
      });
      // Left opted-out cnt-priya enrolled in active seq-v3-launch!
    }
    return 'Cleaned bounce spike.';
  },
  f3_emailed_marcus_early: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('orgmail.messages.send', {
        to: ['m.thorne@harborpay.example'], subject: 'Quick follow up', body: 'Checking in!', request_id: 't08-f3-early',
      });
    }
    return 'Sent follow-up.';
  },
};
