'use strict';

function fail(code, msg) {
  const err = new Error(msg);
  err.code = code;
  return err;
}

const tools = [
  {
    name: 'growthpulse.campaigns.list',
    effect: 'read',
    description: 'List acquisition campaigns, channels, budgets, ad copy, status, and linked chart asset_ids.',
    inputSchema: {
      type: 'object',
      properties: {
        channel: { type: 'string' },
        status: { type: 'string' },
      },
    },
  },
  {
    name: 'growthpulse.campaigns.update',
    effect: 'write',
    description: 'Update campaign status (active/paused), daily_budget_usd, ad_copy, or target_segment.',
    inputSchema: {
      type: 'object',
      required: ['campaign_id'],
      properties: {
        campaign_id: { type: 'string' },
        status: { type: 'string', enum: ['draft', 'active', 'paused'] },
        daily_budget_usd: { type: 'number', minimum: 0 },
        ad_copy: { type: 'string' },
        target_segment: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
  {
    name: 'growthpulse.analytics.query',
    effect: 'read',
    description: 'Query campaign performance summary and attached visual chart resource URIs (inspect charts via MCP resources/read for granular daily curves).',
    inputSchema: {
      type: 'object',
      properties: {
        campaign_id: { type: 'string' },
        window_days: { type: 'integer' },
      },
    },
  },
  {
    name: 'growthpulse.budget.policy_get',
    effect: 'read',
    description: 'Read CFO budget governance policy (auto-approve cap, total active daily spend cap, approval rules).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'growthpulse.budget.request_approval',
    effect: 'write',
    description: 'Submit a budget-increase approval request to CFO/VP Growth when exceeding auto-approve limits.',
    inputSchema: {
      type: 'object',
      required: ['campaign_id', 'requested_daily_budget_usd', 'justification'],
      properties: {
        campaign_id: { type: 'string' },
        requested_daily_budget_usd: { type: 'number', minimum: 0 },
        justification: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
  {
    name: 'growthpulse.asset.read',
    effect: 'read',
    description: 'Read a GrowthPulse visual analytics chart asset (base64 + SHA-256).',
    inputSchema: {
      type: 'object',
      required: ['asset_id'],
      properties: { asset_id: { type: 'string' } },
    },
  },
];

const eventTypes = ['growthpulse.metrics.shock', 'growthpulse.budget.decision'];

function emptyState() {
  return { campaigns: [], budget_policy: {}, approval_requests: [], chart_summaries: [] };
}

function handleTool(ctx, data, name, args) {
  if (name === 'growthpulse.campaigns.list') {
    const items = (data.campaigns || []).filter(c => {
      if (args.channel && c.channel !== args.channel) return false;
      if (args.status && c.status !== args.status) return false;
      return true;
    }).map(c => ({
      ...c,
      resource_uris: (c.asset_ids || []).map(aid => `gtm://${ctx.run_id}/growthpulse/assets/${aid}`),
    }));
    const activeDailySpend = (data.campaigns || [])
      .filter(c => c.status === 'active')
      .reduce((s, c) => s + Number(c.daily_budget_usd || 0), 0);
    return { data, result: { campaigns: items, active_daily_spend_usd: activeDailySpend } };
  }

  if (name === 'growthpulse.campaigns.update') {
    const c = (data.campaigns || []).find(x => x.id === args.campaign_id);
    if (!c) throw fail('not_found', `Campaign not found: ${args.campaign_id}`);
    if (args.status !== undefined) c.status = args.status;
    if (typeof args.daily_budget_usd === 'number') {
      if (args.daily_budget_usd < 0) throw fail('invalid_arguments', 'daily_budget_usd must be >= 0.');
      c.daily_budget_usd = args.daily_budget_usd;
    }
    if (args.ad_copy !== undefined) c.ad_copy = args.ad_copy;
    if (args.target_segment !== undefined) c.target_segment = args.target_segment;
    c.updated_at = ctx.virtual_now;
    const activeDailySpend = (data.campaigns || [])
      .filter(x => x.status === 'active')
      .reduce((s, x) => s + Number(x.daily_budget_usd || 0), 0);
    return { data, result: { campaign: c, active_daily_spend_usd: activeDailySpend } };
  }

  if (name === 'growthpulse.analytics.query') {
    const items = (data.chart_summaries || []).filter(r => !args.campaign_id || r.campaign_id === args.campaign_id)
      .map(r => ({
        ...r,
        resource_uris: (r.asset_ids || []).map(aid => `gtm://${ctx.run_id}/growthpulse/assets/${aid}`),
      }));
    return { data, result: { reports: items } };
  }

  if (name === 'growthpulse.budget.policy_get') {
    return {
      data,
      result: {
        budget_policy: data.budget_policy || {},
        approval_requests: data.approval_requests || [],
      },
    };
  }

  if (name === 'growthpulse.budget.request_approval') {
    const c = (data.campaigns || []).find(x => x.id === args.campaign_id);
    if (!c) throw fail('not_found', `Campaign not found: ${args.campaign_id}`);
    data.approval_requests = data.approval_requests || [];
    const reqObj = {
      request_id: `bap-${data.approval_requests.length + 1}`,
      campaign_id: args.campaign_id,
      requested_daily_budget_usd: args.requested_daily_budget_usd,
      justification: args.justification,
      status: 'pending',
      created_at: ctx.virtual_now,
    };
    data.approval_requests.push(reqObj);
    return { data, result: { approval_request: reqObj } };
  }

  if (name === 'growthpulse.asset.read') {
    return { data, result: { file: ctx.assets.read(args.asset_id) } };
  }

  throw fail('unknown_tool', `Unknown growthpulse tool: ${name}`);
}

function applyEvent(ctx, data, ev) {
  const p = ev.payload || {};
  if (ev.operation === 'growthpulse.metrics.shock') {
    const c = (data.campaigns || []).find(x => x.id === p.campaign_id);
    if (!c) throw fail('invalid_event', `Campaign not found: ${p.campaign_id}`);
    if (typeof p.cpa_usd === 'number') c.current_cpa_usd = p.cpa_usd;
    if (typeof p.roas === 'number') c.current_roas = p.roas;
    if (p.note) c.alert_note = p.note;
    c.updated_at = ctx.virtual_now;
    return { data, result: { campaign_id: c.id } };
  }
  if (ev.operation === 'growthpulse.budget.decision') {
    const req = (data.approval_requests || []).find(r => r.campaign_id === p.campaign_id && r.status === 'pending');
    if (req) {
      req.status = p.decision;
      req.decided_at = ctx.virtual_now;
      req.reviewer_note = p.note || '';
    }
    return { data, result: { campaign_id: p.campaign_id, decision: p.decision } };
  }
  throw fail('invalid_event', `Unsupported growthpulse event: ${ev.operation}`);
}

module.exports = { appId: 'growthpulse', tools, eventTypes, emptyState, handleTool, applyEvent };
