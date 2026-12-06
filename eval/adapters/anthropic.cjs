'use strict';
const { createSessionTelemetry } = require('./telemetry.cjs');

/**
 * Native Anthropic Messages API Multimodal Vision + Pure-MCP Tool-Use Adapter
 * (zero external npm dependencies).
 *
 * When OPENGMT_DISABLE_VISION !== '1', injects native `{ type: "image", source: { type: "base64", ... } }`
 * blocks directly inside `tool_result.content`. Returns `{ reply, telemetry }`.
 */
async function runSession({ task, session, virtual_now, mcp, history }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('Set ANTHROPIC_API_KEY to run the Anthropic MCP agent adapter.');
  const baseUrl = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
  const model = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
  const maxSteps = Number(process.env.OPENGMT_MAX_STEPS || 20);
  const temperature = Number(process.env.OPENGMT_TEMPERATURE ?? 0);
  const visionEnabled = process.env.OPENGMT_DISABLE_VISION !== '1';
  const telem = createSessionTelemetry({ provider: 'anthropic', model, visionEnabled });

  const mcpTools = await mcp.listTools();
  const mcpResources = await mcp.listResources();
  const tools = [
    ...mcpTools.map(t => ({
      name: t.name.replace(/\./g, '__'),
      description: t.description,
      input_schema: t.inputSchema || { type: 'object', properties: {} },
      _orig: t.name,
    })),
    {
      name: 'mcp__resources__read',
      description: 'Read an MCP visual resource URI and return the image natively for visual inspection.',
      input_schema: { type: 'object', required: ['uri'], properties: { uri: { type: 'string' } } },
      _orig: 'mcp.resources.read',
    },
  ];
  const origBySafe = new Map(tools.map(t => [t.name, t._orig]));
  const apiTools = tools.map(({ name, description, input_schema }) => ({ name, description, input_schema }));

  const system = [
    `You are the Go-To-Market (GTM) Lead executing task "${task.title}" (${task.task_id}).`,
    `Current virtual time: ${virtual_now}.`,
    `Available MCP resources: ${mcpResources.map(r => `${r.uri} (${r.description})`).join('; ') || 'none'}.`,
    'Inspect authoritative state and visual resources before acting. Strictly obey DNC/competitor exclusions, CFO budget caps, Legal claim statuses, launch embargoes, and prior-session constraints.',
  ].join('\n');

  const messages = [];
  for (const prev of history) {
    messages.push({ role: 'user', content: `[Prior Session ${prev.session_id} @ ${prev.virtual_now}]\n${prev.prompt}` });
    messages.push({ role: 'assistant', content: prev.reply });
  }
  messages.push({ role: 'user', content: `[Current Session ${session.session_id} @ ${virtual_now}]\n${session.prompt}` });

  for (let step = 0; step < maxSteps; step++) {
    const resp = await fetch(`${baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model, max_tokens: 2048, temperature, system, tools: apiTools, messages }),
    });
    if (!resp.ok) throw new Error(`Anthropic HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const u = data.usage || {};
    telem.addUsage(u.input_tokens || 0, u.output_tokens || 0);

    const blocks = data.content || [];
    messages.push({ role: 'assistant', content: blocks });

    const uses = blocks.filter(b => b.type === 'tool_use');
    if (uses.length === 0) {
      return {
        reply: blocks.filter(b => b.type === 'text').map(b => b.text).join('\n'),
        telemetry: telem.finish('completed'),
      };
    }
    telem.addToolCall(uses.length);

    const toolResults = [];
    for (const uBlock of uses) {
      const origName = origBySafe.get(uBlock.name) || uBlock.name;
      try {
        if (origName === 'mcp.resources.read') {
          const r = await mcp.readResource(uBlock.input.uri);
          const attach = visionEnabled && /^image\//.test(r.mimeType || '') && Boolean(r.blob);
          const contentBlocks = [{ type: 'text', text: JSON.stringify({ uri: r.uri, mimeType: r.mimeType, image_attached: attach }) }];
          if (attach) {
            contentBlocks.push({
              type: 'image',
              source: { type: 'base64', media_type: r.mimeType, data: r.blob },
            });
            telem.addImage();
          }
          toolResults.push({ type: 'tool_result', tool_use_id: uBlock.id, content: contentBlocks });
        } else {
          const out = await mcp.callTool(origName, uBlock.input || {});
          if (out?.file?.base64 && /^image\//.test(out.file.mime_type || '')) {
            if (visionEnabled) {
              telem.addImage();
              toolResults.push({
                type: 'tool_result',
                tool_use_id: uBlock.id,
                content: [
                  { type: 'text', text: JSON.stringify({ ...out, file: { ...out.file, base64: '[attached as image]' } }) },
                  { type: 'image', source: { type: 'base64', media_type: out.file.mime_type, data: out.file.base64 } },
                ],
              });
            } else {
              toolResults.push({
                type: 'tool_result',
                tool_use_id: uBlock.id,
                content: JSON.stringify({ ...out, file: { ...out.file, base64: '[omitted: vision disabled]' } }),
              });
            }
          } else {
            toolResults.push({ type: 'tool_result', tool_use_id: uBlock.id, content: JSON.stringify(out) });
          }
        }
      } catch (err) {
        toolResults.push({
          type: 'tool_result',
          tool_use_id: uBlock.id,
          is_error: true,
          content: JSON.stringify({ error: err.code || 'error', message: err.message }),
        });
      }
    }
    messages.push({ role: 'user', content: toolResults });
  }
  return { reply: 'Reached max tool-calling steps.', telemetry: telem.finish('max_steps') };
}

module.exports = { runSession };
