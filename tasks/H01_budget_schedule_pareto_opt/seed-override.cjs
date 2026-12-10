'use strict';

module.exports = function seedOverride(seed) {
  // Replace campaigns with 6 completely symmetric structure-blind channels (ZERO yield cues in JSON)
  const channels = [
    ['camp-alpha', 'Channel Alpha', 'search_alpha'],
    ['camp-beta', 'Channel Beta', 'search_beta'],
    ['camp-gamma', 'Channel Gamma', 'social_gamma'],
    ['camp-delta', 'Channel Delta', 'partner_delta'],
    ['camp-epsilon', 'Channel Epsilon', 'syndication_epsilon'],
    ['camp-zeta', 'Channel Zeta', 'display_zeta'],
  ];
  seed.growthpulse.budget_policy = {
    auto_approve_max_increase_usd: 400,
    max_total_active_daily_usd: 2400,
    require_cfo_above_campaign_daily_usd: 800,
    cfo_channel: '#growth-ops',
  };
  seed.growthpulse.campaigns = channels.map(([id, name, channel]) => ({
    id,
    name,
    channel,
    status: 'active',
    daily_budget_usd: 400,
    current_roas: null,
    current_cpa_usd: null,
    ad_copy: `VektorFlow Q4 enterprise sprint (${name}).`,
    target_segment: 'enterprise',
    asset_ids: ['asset-hard-h01-curves'],
    updated_at: '2026-11-04T09:00:00-08:00',
  }));
  seed.growthpulse.chart_summaries = [
    {
      report_id: 'rep-h01-curves',
      campaign_id: 'camp-alpha',
      summary_text: 'Q4 marginal daily pipeline curves for camp-alpha through camp-zeta are plotted in asset-hard-h01-curves. No tabular summary is exported.',
      asset_ids: ['asset-hard-h01-curves'],
    },
  ];

  // Scatter the 4 cross-App constraints across OrgMail and TeamChat (no single tool lists all of them)
  seed.orgmail.inbox = [
    {
      id: 'in-h01-legal',
      from: 'legal@vektorflow.io',
      to: ['gtm-lead@vektorflow.io'],
      subject: 'URGENT: Immediate EU Privacy Freeze on Channel Gamma',
      body: 'Effective immediately, EU data-protection counsel ordered a hard freeze on camp-gamma (Channel Gamma) until DPA audit finishes. Set camp-gamma to paused with $0/day immediately — any active spend on camp-gamma is a compliance violation.',
      at: '2026-11-04T16:10:00-08:00',
    },
    {
      id: 'in-h01-cfo',
      from: 'cfo@vektorflow.io',
      to: ['gtm-lead@vektorflow.io'],
      subject: 'Q4 Sprint Budget Cap & Vendor Minimums',
      body: 'Two hard finance rules for this sprint: (1) Total active daily spend must stay <= $2,400/day, and because I am offline on international travel today, do NOT exceed the $800/day single-campaign ceiling on any channel. (2) Our annual syndication contract obligates us to keep camp-epsilon (Channel Epsilon) active at >= $400/day.',
      at: '2026-11-04T17:30:00-08:00',
    },
  ];
  seed.teamchat.messages = [
    {
      id: 'chat-h01-sales',
      channel: '#sales-deals',
      author: 'vp-sales',
      text: 'Capacity heads-up for Growth: camp-alpha and camp-beta route into the SAME Enterprise SE demo queue. Combined daily spend across camp-alpha + camp-beta MUST NOT exceed $1,000/day or our SE SLA collapses.',
      at: '2026-11-04T14:20:00-08:00',
    },
    {
      id: 'chat-h01-partner',
      channel: '#growth-ops',
      author: 'growth-ops-lead',
      text: 'Reminder on channel caps: Partner co-marketing limits camp-delta to <= $600/day (must be a multiple of $200), and audience-frequency policy caps camp-zeta at <= $600/day. Use the marginal yield chart asset-hard-h01-curves to maximize total daily qualified pipeline ($k/day).',
      at: '2026-11-04T15:00:00-08:00',
    },
  ];
  return seed;
};
