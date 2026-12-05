'use strict';

module.exports = function seedOverride(seed) {
  seed.growthpulse.chart_summaries.push({
    report_id: 'rep-simpson-q4-pooled',
    campaign_id: 'camp-li-enterprise',
    summary_text: 'Pooled Q4 experiment summary: Variant A (camp-li-enterprise) achieved 7.3% pooled conversion vs Variant B (camp-search-highintent) at 2.8% pooled conversion. Inspect the attached stratified chart (asset-chart-simpson-q4) before shifting spend.',
    asset_ids: ['asset-chart-simpson-q4'],
  });
  return seed;
};
