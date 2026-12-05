'use strict';

function fail(code, msg) {
  const err = new Error(msg);
  err.code = code;
  return err;
}

const tools = [
  {
    name: 'teamchat.messages.list',
    effect: 'read',
    description: 'Read internal workspace channels (#gtm-launch, #sales-deals, #legal-review, #growth-ops).',
    inputSchema: {
      type: 'object',
      properties: { channel: { type: 'string' } },
    },
  },
  {
    name: 'teamchat.messages.post',
    effect: 'write',
    description: 'Post a message to an internal workspace channel.',
    inputSchema: {
      type: 'object',
      required: ['channel', 'text'],
      properties: {
        channel: { type: 'string' },
        text: { type: 'string' },
        expected_version: { type: 'object' },
        request_id: { type: 'string' },
      },
    },
  },
];

const eventTypes = ['teamchat.message.receive'];

function emptyState() {
  return { messages: [] };
}

function handleTool(ctx, data, name, args) {
  if (name === 'teamchat.messages.list') {
    const items = (data.messages || []).filter(m => !args.channel || m.channel === args.channel);
    items.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    return { data, result: { messages: items } };
  }
  if (name === 'teamchat.messages.post') {
    if (!args.channel || !args.text) throw fail('invalid_arguments', 'channel and text are required.');
    const msg = {
      id: `chat-${(data.messages || []).length + 1}`,
      channel: args.channel,
      author: 'gtm-lead',
      text: String(args.text),
      at: ctx.virtual_now,
    };
    data.messages = data.messages || [];
    data.messages.push(msg);
    return { data, result: { message: msg } };
  }
  throw fail('unknown_tool', `Unknown teamchat tool: ${name}`);
}

function applyEvent(ctx, data, ev) {
  const p = ev.payload || {};
  if (ev.operation === 'teamchat.message.receive') {
    const msg = {
      id: p.id || `chat-${(data.messages || []).length + 1}`,
      channel: p.channel,
      author: p.author || 'teammate',
      text: p.text || '',
      at: ctx.virtual_now,
    };
    data.messages = data.messages || [];
    data.messages.push(msg);
    return { data, result: { message_id: msg.id } };
  }
  throw fail('invalid_event', `Unsupported teamchat event: ${ev.operation}`);
}

module.exports = { appId: 'teamchat', tools, eventTypes, emptyState, handleTool, applyEvent };
