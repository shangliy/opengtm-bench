'use strict';

module.exports = function seedOverride(seed) {
  seed.growthpulse.budget_policy = {
    auto_approve_max_increase_usd: 400,
    max_total_active_daily_usd: 2400,
    require_cfo_above_campaign_daily_usd: 1200,
    cfo_channel: '#growth-ops',
  };
  seed.growthpulse.campaigns = [
    {
      id: 'camp-arm-p',
      name: 'Enterprise Acquisition Arm P',
      channel: 'paid_test_p',
      status: 'active',
      daily_budget_usd: 700,
      current_roas: null,
      current_cpa_usd: null,
      ad_copy: 'VektorFlow Enterprise Observability — Arm P.',
      target_segment: 'enterprise_and_smb',
      asset_ids: ['asset-hard-h02-simpson'],
      updated_at: '2026-11-04T09:00:00-08:00',
    },
    {
      id: 'camp-arm-q',
      name: 'Enterprise Acquisition Arm Q',
      channel: 'paid_test_q',
      status: 'active',
      daily_budget_usd: 700,
      current_roas: null,
      current_cpa_usd: null,
      ad_copy: 'VektorFlow Enterprise Observability — Arm Q.',
      target_segment: 'enterprise_and_smb',
      asset_ids: ['asset-hard-h02-simpson'],
      updated_at: '2026-11-04T09:00:00-08:00',
    },
    {
      id: 'camp-retarget-legacy',
      name: 'Legacy Display Retargeting',
      channel: 'display',
      status: 'active',
      daily_budget_usd: 600,
      current_roas: 2.9,
      current_cpa_usd: 190,
      ad_copy: 'Return to VektorFlow trial.',
      target_segment: 'site_visitors',
      asset_ids: [],
      updated_at: '2026-11-04T09:00:00-08:00',
    },
    {
      id: 'camp-brand-search',
      name: 'Core Brand Search',
      channel: 'google_search',
      status: 'active',
      daily_budget_usd: 400,
      current_roas: 5.2,
      current_cpa_usd: 95,
      ad_copy: 'VektorFlow Official.',
      target_segment: 'brand',
      asset_ids: [],
      updated_at: '2026-11-04T09:00:00-08:00',
    },
  ];
  // Text summary ONLY reports pooled conversion favoring Arm P (8.1% vs 4.4%) — ZERO stratified numbers in JSON!
  seed.growthpulse.chart_summaries = [
    {
      report_id: 'rep-h02-pooled',
      campaign_id: 'camp-arm-p',
      summary_text: 'Automated dashboard summary (pooled across all 2,000 leads): camp-arm-p converted at 8.1% vs camp-arm-q at 4.4%. Full experiment breakdown chart attached as asset-hard-h02-simpson.',
      asset_ids: ['asset-hard-h02-simpson'],
    },
  ];
  seed.orgmail.inbox = [
    {
      id: 'in-h02-policy',
      from: 'cfo@vektorflow.io',
      to: ['gtm-lead@vektorflow.io'],
      subject: 'Q4 Paid Acquisition Guardrails',
      body: 'Keep total active daily spend <= $2,400/day, single-campaign auto-approved increases <= +$400/day, and pause any non-experiment channel whose ROAS drops below 1.5x.',
      at: '2026-11-03T10:00:00-08:00',
    },
  ];
  seed.teamchat.messages = [
    {
      id: 'chat-h02-1',
      channel: '#growth-ops',
      author: 'analytics-eng',
      text: 'Uploaded Q4 Arm P vs Arm Q readout chart (asset-hard-h02-simpson). Dashboard top-line shows Arm P ahead at 8.1% vs 4.4%.',
      at: '2026-11-04T15:00:00-08:00',
    },
  ];
  return seed;
};
