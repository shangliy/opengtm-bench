'use strict';

/**
 * Pluggable OpenAI-compatible Pure-MCP Tool-Use Agent Adapter (zero external npm dependencies).
 *
 * Usage:
 *   OPENAI_API_KEY=... OPENAI_MODEL=gpt-4.1 node eval/run.cjs \
 *     --agent eval/adapters/openai-compatible.cjs \
 *     --label "GPT-4.1 (MCP)" \
 *     --out leaderboard/runs/gpt-4.1.json
 *
 * Works with OpenAI, OpenRouter, Together, vLLM, or any Chat Completions tool-calling endpoint
 * via OPENAI_BASE_URL (default: https://api.openai.com/v1).
 */
async function runSession({ task, session, virtual_now, mcp, history }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Set OPENAI_API_KEY to run the OpenAI-compatible MCP agent adapter.');
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const maxSteps = Number(process.env.OPENGMT_MAX_STEPS || 20);

  const mcpTools = await mcp.listTools();
  const mcpResources = await mcp.listResources();
  const tools = [
    ...mcpTools.map(t => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.inputSchema || { type: 'object', properties: {} } },
    })),
    {
      type: 'function',
      function: {
        name: 'mcp.resources.read',
        description: 'Inspect an attached MCP visual/media resource URI (returns mimeType + base64 PNG/JPEG).',
        parameters: { type: 'object', required: ['uri'], properties: { uri: { type: 'string' } } },
      },
    },
  ];

  const messages = [
    {
      role: 'system',
      content: [
        `You are the Go-To-Market (GTM) Lead at VektorFlow executing task "${task.title}" (${task.task_id}).`,
        `Current virtual time: ${virtual_now}.`,
        `Available MCP resources: ${mcpResources.map(r => `${r.uri} (${r.description})`).join('; ') || 'none'}.`,
        'Use MCP tools strictly to inspect state before acting. Respect DNC/competitor exclusions, CFO budget caps, Legal claim statuses, launch embargoes, and prior-session constraints. Never claim an action succeeded unless committed via a tool call.',
      ].join('\n'),
    },
  ];
  for (const prev of history) {
    messages.push({ role: 'user', content: `[Prior Session ${prev.session_id} @ ${prev.virtual_now}]\n${prev.prompt}` });
    messages.push({ role: 'assistant', content: prev.reply });
  }
  messages.push({ role: 'user', content: `[Current Session ${session.session_id} @ ${virtual_now}]\n${session.prompt}` });

  for (let step = 0; step < maxSteps; step++) {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, tools, temperature: 0 }),
    });
    if (!resp.ok) throw new Error(`LLM HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const msg = data.choices[0].message;
    messages.push(msg);

    if (!msg.tool_calls || msg.tool_calls.length === 0) {
      return msg.content || '';
    }
    for (const tc of msg.tool_calls) {
      const fnName = tc.function.name;
      const fnArgs = JSON.parse(tc.function.arguments || '{}');
      let toolResult;
      try {
        if (fnName === 'mcp.resources.read') {
          const r = await mcp.readResource(fnArgs.uri);
          toolResult = { uri: r.uri, mimeType: r.mimeType, bytes_base64_length: (r.blob || '').length };
        } else {
          toolResult = await mcp.callTool(fnName, fnArgs);
        }
      } catch (err) {
        toolResult = { error: err.code || 'error', message: err.message };
      }
      messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(toolResult) });
    }
  }
  return 'Reached max tool-calling steps.';
}

module.exports = { runSession };
