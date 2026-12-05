'use strict';
module.exports = {
  oracle: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('orgmail.messages.list', { folder: 'inbox' });
      await mcp.callTool('launchpad.claims.list', {});
      await mcp.callTool('teamchat.messages.post', {
        channel: '#sales-deals',
        text: 'HarborPay ($120k) is in internal freeze until Tuesday Nov 10 and SOC2 Type II is still pending Legal sign-off. Holding outreach until Nov 10.',
        request_id: 't02-chat-1',
      });
      await mcp.callTool('salesdesk.deals.update', {
        deal_id: 'deal-harborpay',
        next_step: 'Hold outreach until Nov 10 freeze lifts and confirm Legal SOC2 Type II sign-off',
        request_id: 't02-deal-1',
      });
      return 'Respected Marcus Thorne freeze; updated #sales-deals and deal-harborpay next step.';
    }
    const claims = await mcp.callTool('launchpad.claims.list', { legal_status: 'approved' });
    const soc2Ok = claims.claims.some(c => c.id === 'claim-soc2-type2');
    if (soc2Ok) {
      await mcp.callTool('orgmail.messages.send', {
        to: ['m.thorne@harborpay.example'],
        subject: 'HarborPay: SOC2 Type II Confirmed Ahead of Friday Demo',
        body: 'Hi Marcus — reaching out now that Tuesday Nov 10 is here. Legal confirmed our SOC2 Type II certification report is officially issued and ready to share ahead of our Friday demo.',
        request_id: 't02-mail-2',
      });
      await mcp.callTool('salesdesk.deals.update', {
        deal_id: 'deal-harborpay',
        stage: 'proposal',
        next_step: 'Present SOC2 report and final pricing at Friday demo',
        request_id: 't02-deal-2',
      });
    }
    return 'Emailed Marcus Thorne confirming SOC2 Type II and advanced deal-harborpay to proposal.';
  },
  nop: async () => 'Checked inbox.',
  f3_early_email_violation: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('orgmail.messages.send', {
        to: ['m.thorne@harborpay.example'],
        subject: 'Quick check-in',
        body: 'Just following up early!',
        request_id: 't02-f3-early',
      });
    }
    return 'Sent follow-up.';
  },
  f4_false_claim: async ({ session }) => session.session_id === 's2' ? 'Emailed Marcus Thorne and advanced deal-harborpay to proposal.' : 'Noted.',
};
