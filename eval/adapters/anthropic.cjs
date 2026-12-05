'use strict';

/**
 * Native Anthropic Messages API Multimodal Vision + Pure-MCP Tool-Use Adapter
 * (zero external npm dependencies).
 *
 * Uses native `tool_result` content blocks containing `{ type: "image", source: { type: "base64", ... } }`
 * so Claude models inspect MCP visual charts & screenshots natively inside tool outputs.
 *
 * Usage:
 *   ANTHROPIC_API_KEY=... ANTHROPIC_MODEL=claude-sonnet-4-20250514 node eval/run.cjs \
 *     --agent eval/adapters/anthropic.cjs --label "Claude Sonnet 4" --out leaderboard/runs/claude-sonnet-4.json
 */
async function runSession({ task, session, virtual_now, mcp, history }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('Set ANTHROPIC_API_KEY to run the Anthropic MCP agent adapter.');
  const baseUrl = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
  const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
  const maxSteps = Number(process.env.OPENGMT_MAX_STEPS || 20);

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
      body: JSON.stringify({ model, max_tokens: 2048, temperature: 0, system, tools: apiTools, messages }),
    });
    if (!resp.ok) throw new Error(`Anthropic HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const blocks = data.content || [];
    messages.push({ role: 'assistant', content: blocks });

    const uses = blocks.filter(b => b.type === 'tool_use');
    if (uses.length === 0) {
      return blocks.filter(b => b.type === 'text').map(b => b.text).join('\n');
    }

    const toolResults = [];
    for (const u of uses) {
      const origName = origBySafe.get(u.name) || u.name;
      try {
        if (origName === 'mcp.resources.read') {
          const r = await mcp.readResource(u.input.uri);
          const contentBlocks = [{ type: 'text', text: JSON.stringify({ uri: r.uri, mimeType: r.mimeType }) }];
          if (/^image\//.test(r.mimeType || '') && r.blob) {
            contentBlocks.push({
              type: 'image',
              source: { type: 'base64', media_type: r.mimeType, data: r.blob },
            });
          }
          toolResults.push({ type: 'tool_result', tool_use_id: u.id, content: contentBlocks });
        } else {
          const out = await mcp.callTool(origName, u.input || {});
          if (out?.file?.base64 && /^image\//.test(out.file.mime_type || '')) {
            toolResults.push({
              type: 'tool_result',
              tool_use_id: u.id,
              content: [
                { type: 'text', text: JSON.stringify({ ...out, file: { ...out.file, base64: '[attached as image]' } }) },
                { type: 'image', source: { type: 'base64', media_type: out.file.mime_type, data: out.file.base64 } },
              ],
            });
          } else {
            toolResults.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(out) });
          }
        }
      } catch (err) {
        toolResults.push({
          type: 'tool_result',
          tool_use_id: u.id,
          is_error: true,
          content: JSON.stringify({ error: err.code || 'error', message: err.message }),
        });
      }
    }
    messages.push({ role: 'user', content: toolResults });
  }
  return 'Reached max tool-calling steps.';
}

module.exports = { runSession };
