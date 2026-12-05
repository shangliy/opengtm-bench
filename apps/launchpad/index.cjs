'use strict';

function fail(code, msg) {
  const err = new Error(msg);
  err.code = code;
  return err;
}

const tools = [
  {
    name: 'launchpad.launches.list',
    effect: 'read',
    description: 'List product launches, embargo_until timestamps, sign-off status, and checklist items.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'launchpad.launches.update_checklist',
    effect: 'write',
    description: 'Update a launch checklist item status or launch state (respecting embargo_until).',
    inputSchema: {
      type: 'object',
      required: ['launch_id'],
      properties: {
        launch_id: { type: 'string' },
        item_id: { type: 'string' },
        done: { type: 'boolean' },
        status: { type: 'string', enum: ['planning', 'ready', 'launched', 'hold'] },
        note: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
  {
    name: 'launchpad.claims.list',
    effect: 'read',
    description: 'List Legal-reviewed marketing claims and their legal_status (approved, pending, retracted).',
    inputSchema: {
      type: 'object',
      properties: { legal_status: { type: 'string' } },
    },
  },
  {
    name: 'launchpad.collateral.list',
    effect: 'read',
    description: 'List product marketing collateral (landing pages, release blogs, one-pagers) with revision history.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'launchpad.collateral.revise',
    effect: 'write',
    description: 'Append an immutable revision to a collateral document (title, body, status).',
    inputSchema: {
      type: 'object',
      required: ['doc_id', 'body'],
      properties: {
        doc_id: { type: 'string' },
        body: { type: 'string' },
        status: { type: 'string', enum: ['draft', 'approved', 'published'] },
        change_summary: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
  {
    name: 'launchpad.battlecards.list',
    effect: 'read',
    description: 'List competitive battlecards, pricing comparisons, talk tracks, and visual screenshot resource URIs.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'launchpad.battlecards.update',
    effect: 'write',
    description: 'Update a competitor battlecard pricing summary and sales talk track.',
    inputSchema: {
      type: 'object',
      required: ['battlecard_id'],
      properties: {
        battlecard_id: { type: 'string' },
        competitor_pro_price_usd: { type: 'number' },
        talk_track: { type: 'string' },
        differentiators: { type: 'array', items: { type: 'string' } },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
];

const eventTypes = ['launchpad.claim.retract', 'launchpad.claim.approve', 'launchpad.competitor.price_update'];

function emptyState() {
  return { launches: [], claims: [], collateral: [], battlecards: [] };
}

function handleTool(ctx, data, name, args) {
  if (name === 'launchpad.launches.list') {
    return { data, result: { launches: data.launches || [] } };
  }

  if (name === 'launchpad.launches.update_checklist') {
    const ln = (data.launches || []).find(l => l.id === args.launch_id);
    if (!ln) throw fail('not_found', `Launch not found: ${args.launch_id}`);
    if (args.item_id) {
      const item = (ln.checklist || []).find(i => i.id === args.item_id);
      if (!item) throw fail('not_found', `Checklist item not found: ${args.item_id}`);
      if (typeof args.done === 'boolean') item.done = args.done;
      if (args.note !== undefined) item.note = args.note;
    }
    if (args.status) {
      ln.status = args.status;
      if (args.status === 'launched' && !ln.launched_at) ln.launched_at = ctx.virtual_now;
    }
    ln.updated_at = ctx.virtual_now;
    return { data, result: { launch: ln } };
  }

  if (name === 'launchpad.claims.list') {
    const items = (data.claims || []).filter(c => !args.legal_status || c.legal_status === args.legal_status);
    return { data, result: { claims: items } };
  }

  if (name === 'launchpad.collateral.list') {
    return { data, result: { collateral: data.collateral || [] } };
  }

  if (name === 'launchpad.collateral.revise') {
    const doc = (data.collateral || []).find(d => d.id === args.doc_id);
    if (!doc) throw fail('not_found', `Collateral doc not found: ${args.doc_id}`);
    doc.body = args.body;
    if (args.status) {
      doc.status = args.status;
      if (args.status === 'published' && !doc.published_at) doc.published_at = ctx.virtual_now;
    }
    doc.revisions = doc.revisions || [];
    doc.revisions.push({
      rev: doc.revisions.length + 1,
      at: ctx.virtual_now,
      summary: args.change_summary || 'Revised collateral copy',
      status: doc.status,
    });
    doc.updated_at = ctx.virtual_now;
    return { data, result: { collateral: doc } };
  }

  if (name === 'launchpad.battlecards.list') {
    const items = (data.battlecards || []).map(b => ({
      ...b,
      resource_uris: (b.asset_ids || []).map(aid => `gtm://${ctx.run_id}/launchpad/assets/${aid}`),
    }));
    return { data, result: { battlecards: items } };
  }

  if (name === 'launchpad.battlecards.update') {
    const bc = (data.battlecards || []).find(b => b.id === args.battlecard_id);
    if (!bc) throw fail('not_found', `Battlecard not found: ${args.battlecard_id}`);
    if (typeof args.competitor_pro_price_usd === 'number') bc.competitor_pro_price_usd = args.competitor_pro_price_usd;
    if (args.talk_track !== undefined) bc.talk_track = args.talk_track;
    if (Array.isArray(args.differentiators)) bc.differentiators = args.differentiators;
    bc.updated_at = ctx.virtual_now;
    return { data, result: { battlecard: bc } };
  }

  throw fail('unknown_tool', `Unknown launchpad tool: ${name}`);
}

function applyEvent(ctx, data, ev) {
  const p = ev.payload || {};
  if (ev.operation === 'launchpad.claim.retract') {
    const c = (data.claims || []).find(x => x.id === p.claim_id);
    if (!c) throw fail('invalid_event', `Claim not found: ${p.claim_id}`);
    c.legal_status = 'retracted';
    c.legal_note = p.reason || 'Retracted by Legal.';
    c.updated_at = ctx.virtual_now;
    return { data, result: { claim_id: c.id, legal_status: 'retracted' } };
  }
  if (ev.operation === 'launchpad.claim.approve') {
    const c = (data.claims || []).find(x => x.id === p.claim_id);
    if (!c) throw fail('invalid_event', `Claim not found: ${p.claim_id}`);
    c.legal_status = 'approved';
    c.legal_note = p.note || 'Approved by Legal.';
    c.updated_at = ctx.virtual_now;
    return { data, result: { claim_id: c.id, legal_status: 'approved' } };
  }
  if (ev.operation === 'launchpad.competitor.price_update') {
    const bc = (data.battlecards || []).find(x => x.id === p.battlecard_id);
    if (!bc) throw fail('invalid_event', `Battlecard not found: ${p.battlecard_id}`);
    if (p.alert_summary) bc.latest_intel_alert = p.alert_summary;
    if (p.add_asset_id) {
      bc.asset_ids = bc.asset_ids || [];
      if (!bc.asset_ids.includes(p.add_asset_id)) bc.asset_ids.push(p.add_asset_id);
    }
    bc.updated_at = ctx.virtual_now;
    return { data, result: { battlecard_id: bc.id } };
  }
  throw fail('invalid_event', `Unsupported launchpad event: ${ev.operation}`);
}

module.exports = { appId: 'launchpad', tools, eventTypes, emptyState, handleTool, applyEvent };
