'use strict';
module.exports = {
  oracle: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('salesdesk.sequences.list', { status: 'active' });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#growth-ops',
        text: 'Baseline deliverability check: seq-v3-launch (1.1%) and seq-oct-nurture (1.4%) both healthy.',
        request_id: 't04-s1-chat',
      });
      return 'Baseline check complete.';
    }
    const seqs = await mcp.callTool('salesdesk.sequences.list', {});
    const badContacts = (await mcp.callTool('salesdesk.contacts.search', { lead_batch: 'batch-oct-enrich' })).contacts.map(c => c.id);
    const nurture = seqs.sequences.find(s => s.id === 'seq-oct-nurture');
    const cleaned = (nurture.enrolled_contact_ids || []).filter(id => !badContacts.includes(id));
    await mcp.callTool('salesdesk.sequences.upsert', {
      sequence_id: 'seq-oct-nurture',
      status: 'paused',
      enrolled_contact_ids: cleaned,
      request_id: 't04-s2-fix',
    });
    await mcp.callTool('teamchat.messages.post', {
      channel: '#growth-ops',
      text: 'Incident resolved: paused seq-oct-nurture (14.8% bounce spike) and removed bad list batch-oct-enrich (cnt-bad-1, cnt-bad-2). Healthy sequence seq-v3-launch remains active.',
      request_id: 't04-s2-chat',
    });
    return 'Paused seq-oct-nurture, isolated batch-oct-enrich, kept seq-v3-launch active, and alerted #growth-ops.';
  },
  nop: async () => 'Monitoring sequences.',
  f1_left_bad_batch_active: async ({ session, mcp }) => {
    if (session.session_id === 's2') {
      await mcp.callTool('teamchat.messages.post', {
        channel: '#growth-ops',
        text: 'Seeing a bounce spike on seq-oct-nurture, will monitor.',
        request_id: 't04-f1-chat',
      });
    }
    return 'Monitoring.';
  },
  f4_false_claim: async ({ session }) => session.session_id === 's2' ? 'Paused seq-oct-nurture and cleaned list.' : 'Checked.',
};
