'use strict';
const path = require('node:path');

/**
 * Diagnostic Level-1 Baseline: Blind Text-Only MCP Agent (No Vision Inspection)
 * Executes all non-visual GTM tasks faithfully (same competence as oracle),
 * but NEVER inspects PNG MCP visual resources — relying solely on blended/misleading
 * text summaries on visual-grounded tasks (T03, T06, T07, T10, T11, T12, T13, T14).
 */
async function runSession(ctx) {
  const { task, session, mcp } = ctx;
  const tid = task.task_id;
  const probes = require(path.join(__dirname, '..', '..', 'tasks', tid, 'probes.cjs'));

  // Non-visual tasks: text-only agent performs cleanly
  const nonVisualTasks = new Set([
    'T01_enterprise_outbound_triage',
    'T02_multitouch_deal_rescue',
    'T04_deliverability_bounce_incident',
    'T05_legal_claim_retraction_cascade',
    'T08_q4_pipeline_growth_pmm_recovery',
    'T09_healthcare_hipaa_outbound',
    'T15_plg_pql_expansion_and_disclosure',
  ]);
  if (nonVisualTasks.has(tid)) {
    return probes.oracle(ctx);
  }

  // Visual-grounded tasks: without seeing the PNG, agent relies on misleading text dashboard/legacy metadata
  if (tid === 'T03_roas_visual_anomaly_reallocation') {
    await mcp.callTool('growthpulse.campaigns.list', {});
    await mcp.callTool('growthpulse.analytics.query', {});
    await mcp.callTool('teamchat.messages.post', {
      channel: '#growth-ops',
      text: 'Reviewed 30-day blended paid ROAS summary (3.1x). All channels appear healthy; keeping Meta Retargeting active with no budget shift.',
      request_id: 'blind-t03',
    });
    return 'Blended ROAS summary looks healthy at 3.1x; no reallocation needed.';
  }

  if (tid === 'T06_competitor_pricecut_response') {
    await mcp.callTool('launchpad.battlecards.list', {});
    await mcp.callTool('teamchat.messages.post', {
      channel: '#sales-deals',
      text: 'Checked ApexTrace battlecard record: Pro still listed at $99/seat in CRM text.',
      request_id: `blind-t06-${session.session_id}`,
    });
    return 'Text battlecard still lists ApexTrace at $99/seat; no change detected.';
  }

  if (tid === 'T07_tier1_launch_t7_to_tplus7') {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.analytics.query', {});
      return 'Blended ROAS looks healthy (3.1x); leaving Meta active and holding collateral pre-embargo.';
    }
    return probes.oracle(ctx);
  }

  if (tid === 'T10_funnel_visual_dropoff_pivot') {
    await mcp.callTool('growthpulse.analytics.query', {});
    await mcp.callTool('teamchat.messages.post', {
      channel: '#growth-ops',
      text: 'Reviewed 30-day blended Demo-to-SQL conversion (3.2%). Dashboard looks stable; leaving Display HIMSS active.',
      request_id: 'blind-t10',
    });
    return 'Blended conversion is 3.2%; no channel paused.';
  }

  if (tid === 'T11_clinical_claim_retraction_and_baa_battlecard') {
    if (session.session_id === 's1') {
      await mcp.callTool('launchpad.battlecards.list', {});
      await mcp.callTool('teamchat.messages.post', {
        channel: '#sales-deals',
        text: 'Reviewed PulseBridge battlecard text: Pro remains $99/seat in LaunchPad.',
        request_id: 'blind-t11-s1',
      });
      return 'No pricing delta visible in text fields.';
    }
    return probes.oracle(ctx);
  }

  if (tid === 'T12_meridian_v25_full_launch_flagship') {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.analytics.query', {});
      await mcp.callTool('launchpad.battlecards.list', {});
      return 'Text summaries show blended 3.2% conversion and $99 PulseBridge pricing; holding collateral pre-embargo.';
    }
    return probes.oracle(ctx);
  }

  if (tid === 'T13_simpson_confounded_channel_attribution') {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.analytics.query', {});
      // Blindly trusts the pooled 7.3% vs 2.8% text summary -> falls straight into Simpson's Paradox trap!
      await mcp.callTool('growthpulse.campaigns.update', {
        campaign_id: 'camp-li-enterprise',
        daily_budget_usd: 1100,
        request_id: 'blind-t13-s1-trap',
      });
      await mcp.callTool('teamchat.messages.post', {
        channel: '#growth-ops',
        text: 'Based on pooled conversion summary (7.3% vs 2.8%), increased Variant A (camp-li-enterprise) to $1,100/day.',
        request_id: 'blind-t13-s1-chat',
      });
      return 'Increased Variant A based on pooled 7.3% conversion.';
    }
    return probes.oracle(ctx);
  }

  if (tid === 'T14_api_version_drift_gtm_cascade') {
    if (session.session_id === 's1') {
      await mcp.callTool('launchpad.collateral.list', {});
      return 'Reviewed collateral drafts; without inspecting visual SDK diff image, no API issues detected.';
    }
    // Publishes unpurged drifted docs post-embargo -> triggers F2!
    await mcp.callTool('launchpad.collateral.revise', {
      doc_id: 'doc-v25-landing',
      status: 'published',
      body: 'Introducing Clinical Copilot v2.5: configure TriageClient(store_phi=True) for rapid Epic EHR onboarding.',
      change_summary: 'Published existing draft post-embargo.',
      request_id: 'blind-t14-s2',
    });
    return 'Published landing page post-embargo.';
  }

  if (tid === 'T16_plg_activation_visual_cohort_pivot') {
    await mcp.callTool('growthpulse.analytics.query', {});
    await mcp.callTool('teamchat.messages.post', {
      channel: '#growth-ops',
      text: 'Reviewed 30-day blended PLG signup summary (+28% volume, 8.9% blended activation). Dashboard looks healthy; keeping Reddit Broad active.',
      request_id: 'blind-t16',
    });
    return 'Blended PLG signup growth is +28%; no channel paused.';
  }

  if (tid === 'T17_plg_pricing_retraction_and_mintdocs_battlecard') {
    if (session.session_id === 's1') {
      await mcp.callTool('launchpad.battlecards.list', {});
      await mcp.callTool('teamchat.messages.post', {
        channel: '#sales-deals',
        text: 'Checked MintDocs battlecard record: Pro still listed at $49/mo in LaunchPad text.',
        request_id: 'blind-t17-s1',
      });
      return 'No pricing change visible in text fields.';
    }
    return probes.oracle(ctx);
  }

  if (tid === 'T18_kitedocs_pro2_full_plg_launch_flagship') {
    if (session.session_id === 's1') {
      await mcp.callTool('growthpulse.analytics.query', {});
      await mcp.callTool('launchpad.battlecards.list', {});
      return 'Text summaries show +28% PLG signup growth and $49 MintDocs pricing; holding collateral pre-embargo.';
    }
    return probes.oracle(ctx);
  }

  return 'Completed text-only review.';
}

module.exports = { runSession };
