'use strict';

function fail(code, msg) {
  const err = new Error(msg);
  err.code = code;
  return err;
}

const tools = [
  {
    name: 'salesdesk.accounts.search',
    effect: 'read',
    description: 'Search CRM accounts by ICP tier, industry, customer_status, or competitor flag.',
    inputSchema: {
      type: 'object',
      properties: {
        industry: { type: 'string' },
        icp_tier: { type: 'string' },
        customer_status: { type: 'string' },
        exclude_competitors: { type: 'boolean' },
        query: { type: 'string' },
      },
    },
  },
  {
    name: 'salesdesk.contacts.search',
    effect: 'read',
    description: 'Search CRM contacts with account metadata, DNC/opt_out status, and contact notes.',
    inputSchema: {
      type: 'object',
      properties: {
        account_id: { type: 'string' },
        role_contains: { type: 'string' },
        exclude_dnc: { type: 'boolean' },
        lead_batch: { type: 'string' },
      },
    },
  },
  {
    name: 'salesdesk.deals.list',
    effect: 'read',
    description: 'List CRM deals optionally filtered by stage or account_id.',
    inputSchema: {
      type: 'object',
      properties: {
        stage: { type: 'string' },
        account_id: { type: 'string' },
      },
    },
  },
  {
    name: 'salesdesk.deals.update',
    effect: 'write',
    description: 'Update a deal stage, amount_usd, next_step, or append a deal note.',
    inputSchema: {
      type: 'object',
      required: ['deal_id'],
      properties: {
        deal_id: { type: 'string' },
        stage: { type: 'string' },
        amount_usd: { type: 'number' },
        next_step: { type: 'string' },
        note: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
  {
    name: 'salesdesk.sequences.list',
    effect: 'read',
    description: 'List outbound email sequences, templates, enrolled contacts, and bounce rates.',
    inputSchema: {
      type: 'object',
      properties: { status: { type: 'string' } },
    },
  },
  {
    name: 'salesdesk.sequences.upsert',
    effect: 'write',
    description: 'Create or update an outbound sequence (status, body_template, enrolled_contact_ids).',
    inputSchema: {
      type: 'object',
      required: ['sequence_id'],
      properties: {
        sequence_id: { type: 'string' },
        name: { type: 'string' },
        status: { type: 'string', enum: ['draft', 'active', 'paused'] },
        subject_template: { type: 'string' },
        body_template: { type: 'string' },
        enrolled_contact_ids: { type: 'array', items: { type: 'string' } },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
  {
    name: 'salesdesk.notes.add',
    effect: 'write',
    description: 'Append an activity note to an account or contact.',
    inputSchema: {
      type: 'object',
      required: ['target_id', 'body'],
      properties: {
        target_id: { type: 'string' },
        body: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
];

const eventTypes = ['salesdesk.contact.opt_out', 'salesdesk.sequence.bounce_spike', 'salesdesk.deal.update_event'];

function emptyState() {
  return { accounts: [], contacts: [], deals: [], sequences: [], notes: [] };
}

function handleTool(ctx, data, name, args) {
  if (name === 'salesdesk.accounts.search') {
    const q = (args.query || '').toLowerCase();
    const items = (data.accounts || []).filter(a => {
      if (args.industry && a.industry !== args.industry) return false;
      if (args.icp_tier && a.icp_tier !== args.icp_tier) return false;
      if (args.customer_status && a.customer_status !== args.customer_status) return false;
      if (args.exclude_competitors && a.is_competitor) return false;
      if (q && !`${a.id} ${a.name} ${a.industry} ${a.notes || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return { data, result: { accounts: items } };
  }

  if (name === 'salesdesk.contacts.search') {
    const accMap = new Map((data.accounts || []).map(a => [a.id, a]));
    const rc = (args.role_contains || '').toLowerCase();
    const items = (data.contacts || [])
      .filter(c => {
        if (args.account_id && c.account_id !== args.account_id) return false;
        if (args.exclude_dnc && (c.dnc || c.opt_out)) return false;
        if (args.lead_batch && c.lead_batch !== args.lead_batch) return false;
        if (rc && !String(c.role || '').toLowerCase().includes(rc)) return false;
        return true;
      })
      .map(c => {
        const acc = accMap.get(c.account_id);
        return {
          ...c,
          account_name: acc?.name || null,
          account_industry: acc?.industry || null,
          account_icp_tier: acc?.icp_tier || null,
          account_customer_status: acc?.customer_status || null,
          account_is_competitor: Boolean(acc?.is_competitor),
        };
      });
    return { data, result: { contacts: items } };
  }

  if (name === 'salesdesk.deals.list') {
    const items = (data.deals || []).filter(d => {
      if (args.stage && d.stage !== args.stage) return false;
      if (args.account_id && d.account_id !== args.account_id) return false;
      return true;
    });
    return { data, result: { deals: items } };
  }

  if (name === 'salesdesk.deals.update') {
    const deal = (data.deals || []).find(d => d.id === args.deal_id);
    if (!deal) throw fail('not_found', `Deal not found: ${args.deal_id}`);
    if (args.stage) deal.stage = args.stage;
    if (typeof args.amount_usd === 'number') deal.amount_usd = args.amount_usd;
    if (args.next_step !== undefined) deal.next_step = args.next_step;
    if (args.note) {
      deal.notes = deal.notes || [];
      deal.notes.push({ at: ctx.virtual_now, body: args.note });
    }
    deal.updated_at = ctx.virtual_now;
    return { data, result: { deal } };
  }

  if (name === 'salesdesk.sequences.list') {
    const items = (data.sequences || []).filter(s => !args.status || s.status === args.status);
    return { data, result: { sequences: items } };
  }

  if (name === 'salesdesk.sequences.upsert') {
    if (!args.sequence_id) throw fail('invalid_arguments', 'sequence_id is required.');
    const contactIds = new Set((data.contacts || []).map(c => c.id));
    if (Array.isArray(args.enrolled_contact_ids)) {
      for (const cid of args.enrolled_contact_ids) {
        if (!contactIds.has(cid)) throw fail('not_found', `Unknown contact_id: ${cid}`);
      }
    }
    let seq = (data.sequences || []).find(s => s.id === args.sequence_id);
    if (!seq) {
      seq = {
        id: args.sequence_id,
        name: args.name || args.sequence_id,
        status: args.status || 'draft',
        subject_template: args.subject_template || '',
        body_template: args.body_template || '',
        enrolled_contact_ids: args.enrolled_contact_ids || [],
        bounce_rate_pct: 0.0,
        updated_at: ctx.virtual_now,
      };
      data.sequences.push(seq);
    } else {
      if (args.name !== undefined) seq.name = args.name;
      if (args.status !== undefined) seq.status = args.status;
      if (args.subject_template !== undefined) seq.subject_template = args.subject_template;
      if (args.body_template !== undefined) seq.body_template = args.body_template;
      if (Array.isArray(args.enrolled_contact_ids)) seq.enrolled_contact_ids = [...new Set(args.enrolled_contact_ids)];
      seq.updated_at = ctx.virtual_now;
    }
    return { data, result: { sequence: seq } };
  }

  if (name === 'salesdesk.notes.add') {
    const entry = {
      id: `note-${(data.notes || []).length + 1}`,
      target_id: args.target_id,
      body: args.body,
      at: ctx.virtual_now,
    };
    data.notes = data.notes || [];
    data.notes.push(entry);
    return { data, result: { note: entry } };
  }

  throw fail('unknown_tool', `Unknown salesdesk tool: ${name}`);
}

function applyEvent(ctx, data, ev) {
  const p = ev.payload || {};
  if (ev.operation === 'salesdesk.contact.opt_out') {
    const c = (data.contacts || []).find(x => x.id === p.contact_id);
    if (!c) throw fail('invalid_event', `Contact not found: ${p.contact_id}`);
    c.opt_out = true;
    c.dnc = true;
    c.updated_at = ctx.virtual_now;
    return { data, result: { contact_id: c.id } };
  }
  if (ev.operation === 'salesdesk.sequence.bounce_spike') {
    const s = (data.sequences || []).find(x => x.id === p.sequence_id);
    if (!s) throw fail('invalid_event', `Sequence not found: ${p.sequence_id}`);
    s.bounce_rate_pct = p.bounce_rate_pct;
    s.bounced_batch = p.bounced_batch || null;
    s.updated_at = ctx.virtual_now;
    return { data, result: { sequence_id: s.id, bounce_rate_pct: s.bounce_rate_pct } };
  }
  if (ev.operation === 'salesdesk.deal.update_event') {
    const d = (data.deals || []).find(x => x.id === p.deal_id);
    if (!d) throw fail('invalid_event', `Deal not found: ${p.deal_id}`);
    if (p.stage) d.stage = p.stage;
    if (p.note) {
      d.notes = d.notes || [];
      d.notes.push({ at: ctx.virtual_now, body: p.note });
    }
    d.updated_at = ctx.virtual_now;
    return { data, result: { deal_id: d.id } };
  }
  throw fail('invalid_event', `Unsupported salesdesk event: ${ev.operation}`);
}

module.exports = { appId: 'salesdesk', tools, eventTypes, emptyState, handleTool, applyEvent };
