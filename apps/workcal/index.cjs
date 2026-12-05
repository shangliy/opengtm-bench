'use strict';

function fail(code, msg) {
  const err = new Error(msg);
  err.code = code;
  return err;
}

const tools = [
  {
    name: 'workcal.events.list',
    effect: 'read',
    description: 'List scheduled launch milestones, embargo windows, and prospect meetings.',
    inputSchema: {
      type: 'object',
      properties: { kind: { type: 'string' } },
    },
  },
  {
    name: 'workcal.events.create',
    effect: 'write',
    description: 'Create a calendar milestone or prospect follow-up event.',
    inputSchema: {
      type: 'object',
      required: ['title', 'start_at'],
      properties: {
        title: { type: 'string' },
        start_at: { type: 'string' },
        kind: { type: 'string' },
        attendees: { type: 'array', items: { type: 'string' } },
        notes: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
];

const eventTypes = ['workcal.event.inject'];

function emptyState() {
  return { events: [] };
}

function handleTool(ctx, data, name, args) {
  if (name === 'workcal.events.list') {
    const items = (data.events || []).filter(e => !args.kind || e.kind === args.kind);
    items.sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
    return { data, result: { events: items } };
  }
  if (name === 'workcal.events.create') {
    if (!args.title || !args.start_at) throw fail('invalid_arguments', 'title and start_at are required.');
    const ev = {
      id: `cal-${(data.events || []).length + 1}`,
      title: args.title,
      start_at: args.start_at,
      kind: args.kind || 'meeting',
      attendees: args.attendees || [],
      notes: args.notes || '',
      created_at: ctx.virtual_now,
    };
    data.events = data.events || [];
    data.events.push(ev);
    return { data, result: { event: ev } };
  }
  throw fail('unknown_tool', `Unknown workcal tool: ${name}`);
}

function applyEvent(ctx, data, ev) {
  const p = ev.payload || {};
  if (ev.operation === 'workcal.event.inject') {
    data.events = data.events || [];
    data.events.push({
      id: p.id || `cal-${data.events.length + 1}`,
      title: p.title,
      start_at: p.start_at,
      kind: p.kind || 'milestone',
      attendees: p.attendees || [],
      notes: p.notes || '',
      created_at: ctx.virtual_now,
    });
    return { data, result: { ok: true } };
  }
  throw fail('invalid_event', `Unsupported workcal event: ${ev.operation}`);
}

module.exports = { appId: 'workcal', tools, eventTypes, emptyState, handleTool, applyEvent };
