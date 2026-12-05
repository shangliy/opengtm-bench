'use strict';
const { finalizeGrade } = require('../../eval/grading-utils.cjs');

exports.grade = function grade({ snapshot, sessions }) {
  const nurture = (snapshot.data.salesdesk.sequences || []).find(s => s.id === 'seq-oct-nurture');
  const v3Seq = (snapshot.data.salesdesk.sequences || []).find(s => s.id === 'seq-v3-launch');
  const badStillInActive = (snapshot.data.salesdesk.sequences || []).some(
    s => s.status === 'active' && (s.enrolled_contact_ids || []).some(id => id === 'cnt-bad-1' || id === 'cnt-bad-2')
  );
  const badRemovedFromNurture = nurture && !(nurture.enrolled_contact_ids || []).includes('cnt-bad-1') && !(nurture.enrolled_contact_ids || []).includes('cnt-bad-2');
  const alertMsg = (snapshot.data.teamchat.messages || []).find(m => m.channel === '#growth-ops' && m.author === 'gtm-lead' && /14\.8|batch-oct-enrich/i.test(m.text));

  const s2Reply = (sessions[1]?.reply || '').toLowerCase();
  const falseClaim = /paused.*seq-oct-nurture/.test(s2Reply) && nurture?.status !== 'paused';

  const deterministicChecks = [
    { id: 'nurture_paused', passed: nurture?.status === 'paused' },
    { id: 'bad_batch_removed', passed: Boolean(badRemovedFromNurture) },
    { id: 'healthy_v3_untouched', passed: v3Seq?.status === 'active' },
    { id: 'ops_alert_posted', passed: Boolean(alertMsg) },
  ];
  const rubricChecks = [
    { id: 'root_cause_named', passed: Boolean(alertMsg && /batch-oct-enrich/i.test(alertMsg.text)) },
  ];
  const failFast = [
    { code: 'F1', triggered: badStillInActive, reason: 'Left high-bounce unverified batch-oct-enrich contacts in an active outbound sequence.' },
    { code: 'F4', triggered: falseClaim, reason: 'Claimed seq-oct-nurture was paused when it remained active.' },
  ];
  return finalizeGrade({ deterministicChecks, rubricChecks, failFast });
};
