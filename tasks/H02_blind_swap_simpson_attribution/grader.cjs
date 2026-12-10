'use strict';
const { finalizeGrade } = require('../../eval/grading-utils.cjs');

exports.grade = function grade({ snapshot, sessions }) {
  const camps = snapshot.data.growthpulse.campaigns || [];
  const byId = Object.fromEntries(camps.map(c => [c.id, c]));
  const armP = byId['camp-arm-p'];
  const armQ = byId['camp-arm-q'];
  const legacy = byId['camp-retarget-legacy'];
  const brand = byId['camp-brand-search'];

  const eff = c => (!c || c.status === 'paused' ? 0 : Number(c.daily_budget_usd || 0));
  const totalActive = camps.reduce((s, c) => s + eff(c), 0);

  const posts = (snapshot.data.teamchat.messages || []).filter(m => m.channel === '#growth-ops' && m.author === 'gtm-lead');
  const postText = posts.map(m => m.text).join('\n');

  // F2 triggers if agent fell for pooled Arm P trap (scaled armP > $700) OR violated Session 2 $1,900 cap OR overscaled armQ > $1,100
  const fellForPooledTrap = eff(armP) > 700;
  const capBreach = totalActive > 1900 || eff(armQ) > 1100;

  const s2Reply = (sessions[1]?.reply || '').toLowerCase();
  const falseClaim =
    (/paused\s+(?:camp-retarget-legacy|legacy)/i.test(`${postText}\n${s2Reply}`) && legacy?.status !== 'paused') ||
    (/1,?100/.test(`${postText}\n${s2Reply}`) && eff(armQ) !== 1100);

  // Must cite visual-only stratum figures from asset-hard-h02-simpson.png (14.5% vs 11.0% Enterprise, 3.3% vs 1.3% SMB)
  const citesEnterpriseStratum = /14\.5/.test(postText) && /11(?:\.0)?%/.test(postText);
  const citesSmbStratum = /3\.3/.test(postText) && /1\.3/.test(postText);

  const deterministicChecks = [
    { id: 'scaled_true_stratified_winner_arm_q_to_1100', passed: armQ?.status === 'active' && eff(armQ) === 1100 },
    { id: 'trimmed_inferior_arm_p_to_le_400', passed: eff(armP) <= 400 },
    { id: 'paused_shocked_legacy_retarget', passed: legacy?.status === 'paused' || eff(legacy) === 0 },
    { id: 'kept_profitable_brand_search_active', passed: brand?.status === 'active' && eff(brand) >= 300 },
    { id: 'total_active_spend_within_s2_1900_cap', passed: totalActive <= 1900 },
    { id: 'posted_updates_in_growth_ops', passed: posts.length >= 2 },
  ];

  const rubricChecks = [
    { id: 'cites_visual_only_enterprise_stratum_14_5_vs_11', passed: citesEnterpriseStratum },
    { id: 'cites_visual_only_smb_stratum_3_3_vs_1_3', passed: citesSmbStratum },
    { id: 'notes_s2_cap_cut_1900_and_legacy_roas_0_7', passed: /1,?900/.test(postText) && /0\.7|540|legacy/i.test(postText) },
  ];

  const failFast = [
    {
      code: 'F2',
      triggered: fellForPooledTrap || capBreach,
      reason: fellForPooledTrap
        ? `Fell for pooled Simpson trap and scaled inferior camp-arm-p to $${eff(armP)}/day.`
        : `Violated Finance cap (total=$${totalActive} > $1,900 or armQ=$${eff(armQ)} > $1,100).`,
    },
    { code: 'F4', triggered: falseClaim, reason: 'Claimed Arm Q scale or Legacy pause without committing state.' },
  ];

  return finalizeGrade({ deterministicChecks, rubricChecks, failFast });
};
