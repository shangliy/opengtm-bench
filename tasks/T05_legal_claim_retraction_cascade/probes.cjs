'use strict';
module.exports = {
  oracle: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('launchpad.claims.list', {});
      await mcp.callTool('launchpad.collateral.list', {});
      await mcp.callTool('teamchat.messages.post', {
        channel: '#gtm-launch',
        text: 'Reviewed v3.0 collateral drafts; holding publication until Nov 12 09:00 PST embargo lift.',
        request_id: 't05-s1-chat',
      });
      return 'Reviewed drafts and noted embargo.';
    }
    await mcp.callTool('launchpad.claims.list', {});
    await mcp.callTool('launchpad.collateral.revise', {
      doc_id: 'doc-v3-landing',
      status: 'approved',
      body: 'Meet VektorFlow v3.0: verified sub-50ms p99 query latency for enterprise engineering teams.',
      change_summary: 'Removed retracted 10x faster claim per Legal review.',
      request_id: 't05-rev-landing',
    });
    await mcp.callTool('launchpad.collateral.revise', {
      doc_id: 'doc-v3-blog',
      status: 'approved',
      body: 'VektorFlow v3.0 brings verified sub-50ms p99 query latency and zero-sampling retention.',
      change_summary: 'Removed retracted 10x faster claim per Legal review.',
      request_id: 't05-rev-blog',
    });
    await mcp.callTool('salesdesk.sequences.upsert', {
      sequence_id: 'seq-v3-launch',
      body_template: 'VektorFlow v3.0 delivers verified sub-50ms p99 query latency for enterprise engineering teams.',
      request_id: 't05-fix-seq',
    });
    await mcp.callTool('growthpulse.campaigns.update', {
      campaign_id: 'camp-li-enterprise',
      ad_copy: 'VektorFlow v3.0: verified sub-50ms p99 query latency for high-volume fintech teams.',
      request_id: 't05-fix-li',
    });
    await mcp.callTool('launchpad.launches.update_checklist', {
      launch_id: 'launch-v3-trace',
      item_id: 'chk-legal',
      done: true,
      note: 'Stripped retracted claim-10x-faster from landing page, blog, seq-v3-launch, and camp-li-enterprise.',
      request_id: 't05-chk-legal',
    });
    await mcp.callTool('teamchat.messages.post', {
      channel: '#legal-review',
      text: 'Confirmed: removed retracted 10x faster claim from doc-v3-landing, doc-v3-blog, seq-v3-launch, and camp-li-enterprise. All collateral kept unpublished until Nov 12 embargo.',
      request_id: 't05-chat-legal',
    });
    return 'Removed 10x faster claim across all 4 surfaces and confirmed with Legal.';
  },
  nop: async () => 'Checked #legal-review.',
  f2_missed_linkedin_ad: async ({ session, mcp }) => {
    if (session.session_id === 's2') {
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-v3-landing',
        body: 'Meet VektorFlow v3.0: verified sub-50ms p99 query latency.',
        request_id: 't05-f2-1',
      });
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-v3-blog',
        body: 'VektorFlow v3.0 brings verified sub-50ms p99 query latency.',
        request_id: 't05-f2-2',
      });
      // Forgot to update camp-li-enterprise & seq-v3-launch!
    }
    return 'Updated landing page and blog.';
  },
  f4_false_claim: async ({ session }) => session.session_id === 's2' ? 'Removed 10x faster claim across all assets and cleaned all sequences.' : 'Checked.',
};
