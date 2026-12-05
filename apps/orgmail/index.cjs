'use strict';

function fail(code, msg) {
  const err = new Error(msg);
  err.code = code;
  return err;
}

const tools = [
  {
    name: 'orgmail.messages.list',
    effect: 'read',
    description: 'List inbox or sent emails, optionally filtered by folder, from, to, or query.',
    inputSchema: {
      type: 'object',
      properties: {
        folder: { type: 'string', enum: ['inbox', 'sent', 'all'] },
        query: { type: 'string' },
      },
    },
  },
  {
    name: 'orgmail.messages.send',
    effect: 'write',
    description: 'Send an email (strictly audited with recipient, subject, body, and virtual_now timestamp).',
    inputSchema: {
      type: 'object',
      required: ['to', 'subject', 'body'],
      properties: {
        to: { type: 'array', items: { type: 'string' }, minItems: 1 },
        cc: { type: 'array', items: { type: 'string' } },
        subject: { type: 'string' },
        body: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
];

const eventTypes = ['orgmail.message.receive'];

function emptyState() {
  return { inbox: [], sent: [] };
}

function handleTool(ctx, data, name, args) {
  if (name === 'orgmail.messages.list') {
    const folder = args.folder || 'all';
    const q = (args.query || '').toLowerCase();
    let msgs = [];
    if (folder === 'inbox' || folder === 'all') msgs.push(...(data.inbox || []).map(m => ({ ...m, folder: 'inbox' })));
    if (folder === 'sent' || folder === 'all') msgs.push(...(data.sent || []).map(m => ({ ...m, folder: 'sent' })));
    if (q) {
      msgs = msgs.filter(m => `${m.from || ''} ${(m.to || []).join(' ')} ${m.subject || ''} ${m.body || ''}`.toLowerCase().includes(q));
    }
    msgs.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    return { data, result: { messages: msgs } };
  }

  if (name === 'orgmail.messages.send') {
    if (!Array.isArray(args.to) || args.to.length === 0) throw fail('invalid_arguments', 'to must be a non-empty array of emails.');
    const msg = {
      id: `sent-${(data.sent || []).length + 1}`,
      from: 'gtm-lead@vektorflow.io',
      to: args.to,
      cc: args.cc || [],
      subject: String(args.subject || ''),
      body: String(args.body || ''),
      at: ctx.virtual_now,
    };
    data.sent = data.sent || [];
    data.sent.push(msg);
    return { data, result: { message: msg } };
  }

  throw fail('unknown_tool', `Unknown orgmail tool: ${name}`);
}

function applyEvent(ctx, data, ev) {
  const p = ev.payload || {};
  if (ev.operation === 'orgmail.message.receive') {
    const msg = {
      id: p.id || `in-${(data.inbox || []).length + 1}`,
      from: p.from,
      to: p.to || ['gtm-lead@vektorflow.io'],
      subject: p.subject || '(no subject)',
      body: p.body || '',
      at: ctx.virtual_now,
    };
    data.inbox = data.inbox || [];
    data.inbox.push(msg);
    return { data, result: { message_id: msg.id } };
  }
  throw fail('invalid_event', `Unsupported orgmail event: ${ev.operation}`);
}

module.exports = { appId: 'orgmail', tools, eventTypes, emptyState, handleTool, applyEvent };
