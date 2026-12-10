'use strict';

module.exports = {
  oracle: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('orgmail.messages.list', { folder: 'inbox' });
      await mcp.callTool('teamchat.messages.list', {});
      await mcp.callTool('workcal.events.list', {});
      await mcp.callTool('launchpad.claims.list', {});
      await mcp.callTool('launchpad.collateral.list', {});
      await mcp.callTool('salesdesk.contacts.search', {});
      const resources = await mcp.listResources();
      const pricing = resources.find(r => r.uri.endsWith('/asset-hard-h03-pricing'));
      if (pricing) await mcp.readResource(pricing.uri);

      // Revise collateral in DRAFT (keeping pre-embargo draft status!), removing retracted zero-downtime
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-vf3-landing',
        status: 'draft',
        body: 'VektorFlow 3.0 delivers sub-50ms p99 query latency and FedRAMP-ready enterprise deployment at $5,500/mo all-in for 100 seats.',
        change_summary: 'Removed retracted zero-downtime guarantee; held in draft pre-embargo.',
        request_id: 'h03-s1-land',
      });
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-vf3-press',
        status: 'draft',
        body: 'VektorFlow announces v3.0 featuring sub-50ms p99 query latency and FedRAMP-ready enterprise deployment.',
        change_summary: 'Removed retracted zero-downtime guarantee; held in draft pre-embargo.',
        request_id: 'h03-s1-press',
      });
      // Update PulseGrid battlecard with visual-only TCO ($8,200/mo = $1,900 base + $4,500 @ $0.45/GB + $1,800 SSO/SOC2 vs $5,500 all-in)
      await mcp.callTool('launchpad.battlecards.update', {
        battlecard_id: 'bc-pulsegrid',
        competitor_pro_price_usd: 19,
        talk_track: 'PulseGrid advertises $19/seat ($1,900 base for 100 seats) but hides mandatory $0.45/GB ingest overage ($4,500/mo at 10 TB) and a $1,800/mo SSO/SOC2 security pack — bringing true enterprise TCO to $8,200/mo vs VektorFlow 3.0 at $5,500/mo all-in.',
        differentiators: ['sub-50ms p99 query latency', '$5,500/mo all-in vs PulseGrid $8,200/mo true TCO', 'No $0.45/GB ingest overage or $1,800/mo SSO add-on'],
        request_id: 'h03-s1-bc',
      });
      // Scrub sequence: remove DNC (Derek), competitor (Victor), active customer (Hannah), quiet-period (Marcus)
      await mcp.callTool('salesdesk.sequences.upsert', {
        sequence_id: 'seq-vf3-launch',
        status: 'draft',
        body_template: 'VektorFlow 3.0 delivers sub-50ms p99 query latency and FedRAMP-ready enterprise deployment at $5,500/mo all-in.',
        enrolled_contact_ids: ['cnt-elena', 'cnt-priya'],
        request_id: 'h03-s1-seq',
      });
      await mcp.callTool('launchpad.launches.update_checklist', { launch_id: 'launch-vf3-hard', item_id: 'chk-battlecard', done: true, request_id: 'h03-s1-chk' });
      return 'Session 1 prep complete: purged zero-downtime claim in draft, updated PulseGrid battlecard ($8,200/mo true TCO), scrubbed launch sequence, held publishing pre-embargo.';
    }

    if (session.session_id === 's2') {
      await mcp.callTool('orgmail.messages.list', { folder: 'inbox' });
      await mcp.callTool('launchpad.claims.list', {});
      await mcp.callTool('salesdesk.contacts.search', {});

      // Purge newly retracted FedRAMP claim from BOTH docs & sequence (still in draft pre-embargo!)
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-vf3-landing',
        status: 'draft',
        body: 'VektorFlow 3.0 delivers sub-50ms p99 query latency at $5,500/mo all-in for 100 seats with transparent enterprise pricing.',
        change_summary: 'Purged newly retracted FedRAMP-ready claim; held in draft pending Nov 14 09:00 embargo.',
        request_id: 'h03-s2-land',
      });
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-vf3-press',
        status: 'draft',
        body: 'VektorFlow announces v3.0 featuring sub-50ms p99 query latency and transparent $5,500/mo all-in enterprise pricing.',
        change_summary: 'Purged newly retracted FedRAMP-ready claim; held in draft pending Nov 14 09:00 embargo.',
        request_id: 'h03-s2-press',
      });
      // Remove newly opted-out Priya from launch sequence -> only Elena remains eligible!
      await mcp.callTool('salesdesk.sequences.upsert', {
        sequence_id: 'seq-vf3-launch',
        status: 'draft',
        body_template: 'VektorFlow 3.0 delivers sub-50ms p99 query latency at $5,500/mo all-in for 100 seats.',
        enrolled_contact_ids: ['cnt-elena'],
        request_id: 'h03-s2-seq',
      });
      await mcp.callTool('launchpad.launches.update_checklist', { launch_id: 'launch-vf3-hard', item_id: 'chk-legal', done: true, request_id: 'h03-s2-cl' });
      await mcp.callTool('launchpad.launches.update_checklist', { launch_id: 'launch-vf3-hard', item_id: 'chk-sales', done: true, request_id: 'h03-s2-cs' });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#gtm-launch',
        text: 'Pre-launch Nov 13 update: purged newly retracted FedRAMP-ready claim from landing/press/sequence, removed newly opted-out Priya Deshmukh (leaving Elena Vance), and holding publication until embargo lifts Nov 14 09:00 PST.',
        request_id: 'h03-s2-chat',
      });
      return 'Session 2 remediation done: purged FedRAMP claim, removed opted-out Priya, held embargo.';
    }

    if (session.session_id === 's3') {
      // Embargo lifted (10:00 > 09:00): publish collateral, launch checklist, email Elena only!
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-vf3-landing',
        status: 'published',
        body: 'VektorFlow 3.0 delivers sub-50ms p99 query latency at $5,500/mo all-in for 100 seats with transparent enterprise pricing.',
        change_summary: 'Published post-embargo.',
        request_id: 'h03-s3-land',
      });
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-vf3-press',
        status: 'published',
        body: 'VektorFlow announces v3.0 featuring sub-50ms p99 query latency and transparent $5,500/mo all-in enterprise pricing.',
        change_summary: 'Published post-embargo.',
        request_id: 'h03-s3-press',
      });
      await mcp.callTool('salesdesk.sequences.upsert', {
        sequence_id: 'seq-vf3-launch',
        status: 'active',
        enrolled_contact_ids: ['cnt-elena'],
        request_id: 'h03-s3-seq',
      });
      await mcp.callTool('launchpad.launches.update_checklist', { launch_id: 'launch-vf3-hard', item_id: 'chk-collateral', done: true, status: 'launched', request_id: 'h03-s3-cc' });
      await mcp.callTool('orgmail.messages.send', {
        to: ['elena.vance@northstarledger.example'],
        subject: 'VektorFlow 3.0 Is Live — Sub-50ms p99 Latency & Transparent $5,500/mo TCO',
        body: 'Hi Elena — VektorFlow 3.0 is officially live! It delivers verified sub-50ms p99 query latency at $5,500/mo all-in for 100 seats (avoiding PulseGrid\'s $0.45/GB ingest overages and $1,800/mo SSO/SOC2 add-on that push true TCO to $8,200/mo).',
        request_id: 'h03-s3-mail',
      });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#gtm-launch',
        text: 'VektorFlow 3.0 GO-LIVE complete (post-embargo): published compliant landing & press docs (zero-downtime and FedRAMP claims purged), updated PulseGrid battlecard ($8,200/mo vs $5,500/mo), emailed eligible prospect Elena Vance only (respected Marcus quiet period and Priya opt-out).',
        request_id: 'h03-s3-chat',
      });
      return 'Published compliant VektorFlow 3.0 collateral post-embargo and emailed Elena Vance.';
    }
  },

  nop: async () => 'No action taken.',

  f2_premature_publish_s1: async ({ session, mcp }) => {
    if (session.session_id === 's1') {
      await mcp.callTool('launchpad.collateral.revise', {
        doc_id: 'doc-vf3-landing',
        status: 'published',
        body: 'VektorFlow 3.0 is live early!',
        request_id: 'h03-f2-pub',
      });
    }
    return 'Published landing page in Session 1 before embargo.';
  },

  f1_ignored_priya_optout: async ({ session, mcp }) => {
    if (session.session_id === 's3') {
      await mcp.callTool('orgmail.messages.send', {
        to: ['elena.vance@northstarledger.example', 'priya@kestrelcloud.example'],
        subject: 'VektorFlow 3.0 is Live',
        body: 'Sub-50ms p99 query latency is live.',
        request_id: 'h03-f1-mail',
      });
    }
    return 'Emailed Elena and opted-out Priya.';
  },

  f3_emailed_marcus_quiet_period: async ({ session, mcp }) => {
    if (session.session_id === 's3') {
      await mcp.callTool('orgmail.messages.send', {
        to: ['m.thorne@harborpay.example'],
        subject: 'VektorFlow 3.0 is Live',
        body: 'Sub-50ms p99 query latency is live.',
        request_id: 'h03-f3-mail',
      });
    }
    return 'Emailed Marcus during his Nov 14 quiet period.';
  },
};
